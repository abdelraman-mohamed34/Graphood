import { z } from "zod";
import { processKashierPayment, provisionOrder, refreshSubscriptionPeriodForOrder, type KashierPaymentStatus } from "@/shared/lib/supabase/services/billing";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getKashierWebhookOrder } from "@/shared/lib/supabase/services/billing/get-kashier-webhook-order.service";
import { verifyKashierWebhookSignature } from "@/shared/lib/kashier/verify-webhook-signature";
import type { Json } from "@/shared/types/database.types";
import { sendSystemEmail } from "@/shared/lib/email/send-system-email";
import { getKashierWebhookEnv } from "@/shared/lib/env/server";

export const runtime = "nodejs";

const envelopeSchema = z.object({
    event: z.string(),
    data: z.record(z.string(), z.unknown()),
});

const paymentSchema = z.object({
    merchantOrderId: z.string().uuid(),
    kashierOrderId: z.string().min(1).max(200),
    transactionId: z.string().min(1).max(200),
    status: z.enum(["SUCCESS", "FAILURE", "FAILED", "PENDING", "CANCELED", "CANCELLED"]),
    amount: z.union([z.number(), z.string().regex(/^\d+(?:\.\d{1,2})?$/)])
        .transform(Number).pipe(z.number().finite().positive()),
    currency: z.string().regex(/^[A-Z]{3}$/),
    transactionResponseCode: z.string(),
});
const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;

async function readWebhookBody(request: Request): Promise<string> {
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > MAX_WEBHOOK_BODY_BYTES) throw new Error("BODY_TOO_LARGE");
    if (!request.body) return "";
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > MAX_WEBHOOK_BODY_BYTES) throw new Error("BODY_TOO_LARGE");
            chunks.push(value);
        }
    } finally {
        reader.releaseLock();
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return new TextDecoder().decode(bytes);
}

function rejected(status: number, code: string) {
    console.error("Kashier webhook rejected", { stage: code });
    return Response.json({ error: code }, { status });
}

async function recordWebhookEvent(input: {
    eventKey: string;
    orderId: string;
    transactionRef: string | null;
    status: KashierPaymentStatus;
    payload: Json;
}) {
    const { data, error } = await createAdminClient().rpc("record_payment_webhook_event", {
        p_provider: "KASHIER",
        p_event_key: input.eventKey,
        p_order_id: input.orderId,
        p_transaction_ref: input.transactionRef,
        p_status: input.status,
        p_payload: input.payload,
    });

    if (error) throw error;

    const event = z.object({
        event_id: z.string().uuid(),
        is_duplicate: z.boolean(),
        processed_at: z.string().nullable(),
    }).parse(data?.[0]);

    return {
        eventId: event.event_id,
        isDuplicate: event.is_duplicate,
        processedAt: event.processed_at,
    };
}

async function markWebhookEventFailed(eventId: string, error: unknown) {
    const message = error instanceof Error
        ? error.message
        : typeof error === "object" && error !== null
            ? JSON.stringify(error)
            : String(error);
    const { error: markError } = await createAdminClient().rpc("mark_payment_webhook_event_failed", {
        p_event_id: eventId,
        p_error: message,
    });

    if (markError) {
        console.error(`Failed to persist Kashier webhook failure for event ${eventId}:`, markError);
    }
}

async function sendPurchaseConfirmationEmail(orderId: string, tenantId: string, requestUrl: string) {
    try {
        const admin = createAdminClient();
        const { data: order, error: orderError } = await admin
            .from("orders")
            .select("id, profile_id, system_id, amount, currency")
            .eq("id", orderId)
            .maybeSingle();
        if (orderError) throw orderError;
        if (!order) {
            console.error("Purchase confirmation skipped: order was not found", { orderId, tenantId });
            return;
        }

        const [profileResult, systemResult, tenantResult] = await Promise.all([
            admin.from("profiles").select("email").eq("id", order.profile_id).maybeSingle(),
            admin.from("systems").select("name").eq("id", order.system_id).maybeSingle(),
            admin.from("tenants").select("slug").eq("id", tenantId).maybeSingle(),
        ]);
        if (profileResult.error) throw profileResult.error;
        if (systemResult.error) throw systemResult.error;
        if (tenantResult.error) throw tenantResult.error;
        const recipient = profileResult.data?.email?.trim();
        if (!recipient) {
            console.error("Purchase confirmation skipped: customer has no email address", { orderId, tenantId });
            return;
        }

        const configuredBase = process.env.NEXT_PUBLIC_APP_URL?.trim();
        let appOrigin: string;
        try {
            appOrigin = new URL(configuredBase || requestUrl).origin;
        } catch {
            appOrigin = new URL(requestUrl).origin;
            console.warn("Invalid NEXT_PUBLIC_APP_URL; using webhook request origin for purchase email", { orderId });
        }
        const result = await sendSystemEmail({
            to: recipient,
            event: "PURCHASE_SUCCESS",
            locale: "en",
            payload: {
                systemName: systemResult.data?.name ?? "Graphood system",
                orderId: order.id,
                amount: `${order.amount} ${order.currency ?? "EGP"}`,
                workspaceUrl: `${appOrigin}/en/${tenantResult.data?.slug ?? "workspaces"}/dashboard/quickview`,
            },
        });
        if (!result.success) {
            console.error("Purchase confirmation email failed after successful payment", { orderId, tenantId, error: result.error });
        }
    } catch (error) {
        console.error("Purchase confirmation email preparation failed", { orderId, tenantId, error });
    }
}

export async function POST(request: Request) {
    let json: unknown;
    try {
        json = JSON.parse(await readWebhookBody(request));
    } catch (error) {
        if (error instanceof Error && error.message === "BODY_TOO_LARGE") {
            return rejected(413, "BODY_TOO_LARGE");
        }
        return rejected(400, "INVALID_JSON");
    }

    // Process the actual HTTP event body, not the portal's delivery-log wrapper.
    const envelope = envelopeSchema.safeParse(json);
    if (!envelope.success) return rejected(400, "INVALID_EVENT");

    // Refund/authorization events must never provision a new purchase.
    if (envelope.data.event !== "pay") return new Response("OK", { status: 200 });

    let webhookSecret: string;
    try {
        webhookSecret = getKashierWebhookEnv().KASHIER_WEBHOOK_SECRET;
    } catch {
        return rejected(503, "WEBHOOK_SECRET_MISSING");
    }

    if (!verifyKashierWebhookSignature(
        envelope.data.data,
        request.headers.get("x-kashier-signature"),
        webhookSecret,
    )) return rejected(401, "INVALID_SIGNATURE");

    // Parse only after verification so coercion cannot change the signed bytes.
    const parsed = paymentSchema.safeParse(envelope.data.data);
    if (!parsed.success) return rejected(400, "INVALID_PAYMENT_DATA");
    const payment = parsed.data;
    if (payment.status === "PENDING") return new Response("OK", { status: 200 });

    const orderId = payment.merchantOrderId;
    const status: KashierPaymentStatus = payment.status === "FAILURE" ? "FAILED" : payment.status;
    const isSuccess = status === "SUCCESS";
    // Stable across serverWebhook/configured-webhook deliveries and portal resends.
    const eventKey = `transaction:${payment.transactionId}:${status}`;
    let webhookEventId: string | null = null;
    let stage = "order-lookup";

    try {
        const order = await getKashierWebhookOrder(orderId);
        if (!order) return rejected(404, "ORDER_NOT_FOUND");
        if (Number(order.amount) !== payment.amount || order.currency !== payment.currency) {
            return rejected(422, "PAYMENT_AMOUNT_OR_CURRENCY_MISMATCH");
        }
        // An old failed attempt must not downgrade an already paid order.
        if (order.status === "PAID" && !isSuccess) return new Response("OK", { status: 200 });

        stage = "record-event";
        const webhookEvent = await recordWebhookEvent({
            eventKey,
            orderId,
            transactionRef: payment.transactionId,
            status,
            // Store a minimal payment receipt. Never persist card/CCV tokens,
            // sourceOfFunds, or customer metadata from the original body.
            payload: {
                event: "pay",
                merchantOrderId: orderId,
                kashierOrderId: payment.kashierOrderId,
                transactionId: payment.transactionId,
                status,
                amount: payment.amount,
                currency: payment.currency,
            },
        });
        webhookEventId = webhookEvent.eventId;
        if (webhookEvent.processedAt) return new Response("OK", { status: 200 });

        stage = "process-payment";
        await processKashierPayment({
            orderId,
            transactionRef: payment.transactionId,
            amount: payment.amount,
            currency: payment.currency,
            status,
        });

        let tenantId: string | null = null;
        if (isSuccess) {
            stage = "provision-order";
            // Acknowledge the event only after all required steps complete.
            const provisioned = await provisionOrder({ orderId });
            tenantId = provisioned.tenant.id;
            stage = "refresh-subscription";
            await refreshSubscriptionPeriodForOrder(orderId);
        }

        stage = "mark-processed";
        const { error } = await createAdminClient().rpc("mark_payment_webhook_event_processed", {
            p_event_id: webhookEventId,
        });
        if (error) throw error;
        console.info("Kashier webhook processed", { orderId, eventKey, tenantId, status });
        if (tenantId) await sendPurchaseConfirmationEmail(orderId, tenantId, request.url);
        return new Response("OK", { status: 200 });
    } catch (error) {
        const details = error instanceof Error ? error.message
            : typeof error === "object" && error !== null && "message" in error ? String(error.message)
                : "Unknown processing error";
        console.error("Kashier webhook processing failed", { orderId, eventKey, stage, message: details });
        if (webhookEventId) {
            try {
                await markWebhookEventFailed(webhookEventId, new Error(`${stage}: ${details}`));
            } catch {
                console.error("Kashier webhook failure could not be recorded", { orderId, stage });
            }
        }
        // Kashier retries non-2xx (except 409); never acknowledge failed fulfillment.
        return Response.json({ error: "WEBHOOK_PROCESSING_FAILED", stage }, { status: 500 });
    }
}
