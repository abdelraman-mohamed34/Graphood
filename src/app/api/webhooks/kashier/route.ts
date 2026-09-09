import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { processKashierPayment, provisionOrder, refreshSubscriptionPeriodForOrder, type KashierPaymentStatus } from "@/shared/lib/supabase/services/billing";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import type { Json } from "@/shared/types/database.types";
import { sendSystemEmail } from "@/shared/lib/email/send-system-email";

export const runtime = "nodejs";

const payloadSchema = z.object({
    id: z.union([z.string(), z.number()]).optional(),
    eventId: z.union([z.string(), z.number()]).optional(),
    merchantOrderId: z.union([z.string(), z.number()]).optional(),
    orderId: z.union([z.string(), z.number()]).optional(),
    order: z.union([z.string(), z.number()]).optional(),
    sessionId: z.union([z.string(), z.number()]).optional(),
    kashierOrderId: z.union([z.string(), z.number()]).optional(),
    transactionId: z.union([z.string(), z.number()]).optional(),
    transactionRef: z.union([z.string(), z.number()]).optional(),
    transactionReference: z.union([z.string(), z.number()]).optional(),
    reference: z.union([z.string(), z.number()]).optional(),
    status: z.string().optional(),
    paymentStatus: z.string().optional(),
    amount: z.coerce.number().positive().optional(),
    currency: z.string().trim().length(3).optional(),
    hash: z.string().optional(),
    metaData: z.record(z.string(), z.any()).optional(),
}).passthrough();

const acceptedStatuses = new Set<KashierPaymentStatus>(["SUCCESS", "PAID", "COMPLETED", "FAILED", "CANCELED", "CANCELLED"]);
const uuidSchema = z.string().uuid();

function stringValue(value: unknown) {
    const result = typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
    return result && result !== "NA" ? result : null;
}

async function resolveInternalOrderId(payload: z.infer<typeof payloadSchema>) {
    const metadata = payload.metaData;
    const candidates = [
        payload.merchantOrderId,
        payload.orderId,
        payload.order,
        payload.sessionId,
        payload.kashierOrderId,
        metadata && typeof metadata.orderId === "string" ? metadata.orderId : undefined,
    ].map(stringValue).filter((value): value is string => Boolean(value));

    const admin = createAdminClient();
    for (const candidate of candidates) {
        if (uuidSchema.safeParse(candidate).success) {
            const { data, error } = await admin.from("orders").select("id").eq("id", candidate).maybeSingle();
            if (error) throw error;
            if (data?.id) return data.id;
        }

        const { data, error } = await admin
            .from("payments")
            .select("order_id")
            .eq("provider", "KASHIER")
            .eq("provider_reference", candidate)
            .maybeSingle();
        if (error) throw error;
        if (data?.order_id) return data.order_id;
    }

    return null;
}

async function verifyKashierSession(sessionId: string) {
    const mode = process.env.KASHIER_MODE?.trim().toLowerCase() || "test";
    const baseUrl = process.env.KASHIER_API_URL?.trim() || (mode === "live"
        ? "https://api.kashier.io/v3/payment/sessions"
        : "https://test-api.kashier.io/v3/payment/sessions");
    const secretKey = process.env.KASHIER_SECRET_KEY?.trim();
    const apiKey = process.env.KASHIER_API_KEY?.trim();

    if (!secretKey || !apiKey) return null;

    try {
        const response = await fetch(`${baseUrl}/${encodeURIComponent(sessionId)}`, {
            method: "GET",
            headers: {
                Accept: "application/json",
                Authorization: secretKey,
                "api-key": apiKey,
            },
            cache: "no-store",
        });
        const responseText = await response.text();
        const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
        if (!response.ok) {
            console.error("Kashier session verification HTTP error:", { status: response.status, statusText: response.statusText, contentType, body: responseText.slice(0, 500) });
            return null;
        }
        let body: Record<string, unknown>;
        try {
            body = JSON.parse(responseText) as Record<string, unknown>;
        } catch (error) {
            console.error("Kashier session verification non-JSON response:", { status: response.status, contentType, body: responseText.slice(0, 500), error });
            return null;
        }
        const data = typeof body.data === "object" && body.data !== null
            ? body.data as Record<string, unknown>
            : body;
        return {
            status: stringValue(data.status ?? data.paymentStatus),
            amount: typeof data.amount === "number" || typeof data.amount === "string" ? Number(data.amount) : undefined,
            currency: stringValue(data.currency)?.toUpperCase(),
            transactionRef: stringValue(data.transactionId ?? data.transactionRef ?? data.transactionReference),
        };
    } catch (error) {
        console.error("Kashier session verification failed:", error);
        return null;
    }
}

function getWebhookEventKey(payload: z.infer<typeof payloadSchema>, rawBody: string) {
    const gatewayEventId = payload.eventId ?? payload.id;
    const transactionRef = payload.transactionId ?? payload.transactionRef ?? payload.transactionReference ?? payload.reference;

    if (gatewayEventId != null && String(gatewayEventId).trim()) {
        return String(gatewayEventId).trim();
    }

    if (transactionRef != null && String(transactionRef).trim()) {
        return `transaction:${String(transactionRef).trim()}`;
    }

    return `payload:${createHash("sha256").update(rawBody, "utf8").digest("hex")}`;
}

function hasValidWebhookSignature(request: Request, rawBody: string, payload: z.infer<typeof payloadSchema>) {
    const secret = process.env.KASHIER_WEBHOOK_SECRET?.trim();
    if (!secret) return false;
    const supplied = request.headers.get("x-kashier-signature")
        ?? request.headers.get("x-webhook-signature")
        ?? request.headers.get("x-signature")
        ?? request.headers.get("x-kashier-hmac")
        ?? payload.hash
        ?? (typeof (payload as Record<string, unknown>).signature === "string"
            ? (payload as Record<string, unknown>).signature as string
            : null);
    if (!supplied) return false;
    const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
    const normalized = supplied.trim().replace(/^sha256=/i, "").toLowerCase();
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(normalized, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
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
    // Read the untouched request bytes before any JSON parsing. Kashier signs
    // this exact body representation.
    const rawBody = await request.text();

    let json: unknown;
    try {
        json = JSON.parse(rawBody);
    } catch {
        console.error("Invalid Kashier webhook JSON.");
        return new Response("OK", { status: 200 });
    }

    const root = typeof json === "object" && json !== null ? json as Record<string, unknown> : {};
    const payloadRoot = typeof root.payload === "object" && root.payload !== null
        ? root.payload as Record<string, unknown>
        : {};
    const data = typeof root.data === "object" && root.data !== null
        ? root.data as Record<string, unknown>
        : typeof payloadRoot.data === "object" && payloadRoot.data !== null
            ? payloadRoot.data as Record<string, unknown>
            : {};
    const paymentParams = typeof root.paymentParams === "object" && root.paymentParams !== null
        ? root.paymentParams as Record<string, unknown>
        : {};
    const candidate = { ...root, ...payloadRoot, ...data, ...paymentParams };
    const parsed = payloadSchema.safeParse(candidate);
    if (!parsed.success) {
        console.error("Invalid Kashier webhook payload:", parsed.error);
        return new Response("OK", { status: 200 });
    }

    const payload = parsed.data;
    if (!hasValidWebhookSignature(request, rawBody, payload)) {
        console.error("Invalid Kashier webhook signature.", {
            receivedSignatureHeader: ["x-kashier-signature", "x-webhook-signature", "x-signature", "x-kashier-hmac"]
                .some((name) => Boolean(request.headers.get(name))),
            hasPayloadHash: Boolean(payload.hash),
        });
        return new Response("OK", { status: 200 });
    }
    const metadata = payload.metaData ?? {};
    const extractedProfileId = stringValue(metadata.profileId ?? payloadRoot.profileId ?? data.profileId ?? paymentParams.profileId);
    const extractedSystemId = stringValue(metadata.systemId ?? payloadRoot.systemId ?? data.systemId ?? paymentParams.systemId);
    let orderId: string | null = null;
    try {
        orderId = await resolveInternalOrderId(payload);
    } catch (error) {
        console.error("Kashier webhook order lookup failed:", error);
        return new Response("OK", { status: 200 });
    }
    // Kashier's `pay` webhook uses `kashierOrderId` instead of `sessionId`.
    // Both identify the provider payment session used for authoritative
    // verification.
    const sessionId = stringValue(payload.sessionId ?? payload.kashierOrderId);
    let authorityVerification: Awaited<ReturnType<typeof verifyKashierSession>> = null;
    if (orderId && sessionId) {
        authorityVerification = await verifyKashierSession(sessionId);
    }
    if (!authorityVerification) {
        // A signed server webhook is still processable when Kashier's
        // secondary session lookup is unavailable (for example, when
        // kashierOrderId is not accepted by the sessions endpoint).
        console.warn("Kashier provider verification unavailable; using signed webhook payload", {
            orderId,
            providerOrderId: sessionId,
        });
    }
    const status = (authorityVerification?.status ?? payload.status ?? payload.paymentStatus ?? "").toUpperCase() as KashierPaymentStatus;
    const transactionRef = authorityVerification?.transactionRef
        ?? stringValue(payload.transactionId ?? payload.transactionRef ?? payload.transactionReference ?? payload.reference)
        ?? "";
    const eventKey = getWebhookEventKey(payload, rawBody);

    if (!orderId || !acceptedStatuses.has(status)) {
        console.error("Kashier webhook order could not be matched to an internal order.", {
            merchantOrderId: payload.merchantOrderId,
            orderId: payload.orderId,
            order: payload.order,
            sessionId: payload.sessionId,
        });
        return new Response("OK", { status: 200 });
    }

    const isSuccess = ["SUCCESS", "PAID", "COMPLETED"].includes(status);

    if (isSuccess && !transactionRef) {
        return new Response("OK", { status: 200 });
    }

    let webhookEventId: string | null = null;

    try {
        const webhookEvent = await recordWebhookEvent({
            eventKey,
            orderId,
            transactionRef: transactionRef || null,
            status,
            payload: json as Json,
        });

        webhookEventId = webhookEvent.eventId;

        if (webhookEvent.isDuplicate && webhookEvent.processedAt) {
            return new Response("OK", { status: 200 });
        }

        await processKashierPayment({
            orderId,
            transactionRef,
            amount: authorityVerification?.amount ?? payload.amount ?? 0,
            currency: (authorityVerification?.currency ?? payload.currency ?? "").toUpperCase(),
            status
        });

        if (isSuccess) {
            console.info("Kashier provisioning identifiers", {
                orderId,
                profileId: extractedProfileId,
                systemId: extractedSystemId,
            });
            const provisioned = await provisionOrder({ orderId, webhookEventId });
            await refreshSubscriptionPeriodForOrder(orderId);
            await sendPurchaseConfirmationEmail(orderId, provisioned.tenant.id, request.url);
        }

        if (!isSuccess) {
            const { error } = await createAdminClient().rpc("mark_payment_webhook_event_processed", {
                p_event_id: webhookEventId,
            });
            if (error) throw error;
        }

        return new Response("OK", { status: 200 });
    } catch (error) {
        console.error(`Kashier webhook processing failed for order ${orderId}:`, error);
        const details = error instanceof Error
            ? { name: error.name, message: error.message, stack: error.stack }
            : error;
        console.error("CRITICAL_PROVISION_ERROR:", JSON.stringify(details, null, 2));
        if (webhookEventId) {
            await markWebhookEventFailed(webhookEventId, error);
        }
        return new Response("OK", { status: 200 });
    }
}
