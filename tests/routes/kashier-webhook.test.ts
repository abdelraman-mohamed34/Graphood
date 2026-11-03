jest.mock("@/shared/lib/supabase/admin", () => ({ createAdminClient: jest.fn() }));
jest.mock("@/shared/lib/supabase/services/billing/get-kashier-webhook-order.service", () => ({ getKashierWebhookOrder: jest.fn() }));
jest.mock("@/shared/lib/supabase/services/billing", () => ({
    processKashierPayment: jest.fn(), provisionOrder: jest.fn(), refreshSubscriptionPeriodForOrder: jest.fn(),
}));
jest.mock("@/shared/lib/email/send-system-email", () => ({ sendSystemEmail: jest.fn() }));

import { createHmac } from "node:crypto";
import { POST } from "@/app/api/webhooks/kashier/route";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getKashierWebhookOrder } from "@/shared/lib/supabase/services/billing/get-kashier-webhook-order.service";
import { processKashierPayment, provisionOrder } from "@/shared/lib/supabase/services/billing";

const orderId = "11111111-1111-4111-8111-111111111111";
const eventId = "22222222-2222-4222-8222-222222222222";
// Same pay/data structure as the reported delivery; no customer/card data is needed.
const data = {
    amount: 200, channel: "online | e-commerce", currency: "EGP",
    kashierOrderId: "33333333-3333-4333-8333-333333333333",
    merchantOrderId: orderId, method: "card", orderReference: "TEST-ORDER",
    status: "SUCCESS", transactionId: "TX-TEST", transactionResponseCode: "00",
    signatureKeys: ["amount", "channel", "currency", "kashierOrderId", "merchantOrderId", "method", "orderReference", "status", "transactionId", "transactionResponseCode"],
    sourceOfFunds: { cardInfo: { ccvToken: "do-not-persist", cardDataToken: "do-not-persist" } },
    metaData: { orderId: "untrusted-order" },
};
const rpc = jest.fn();
const oldApiKey = process.env.KASHIER_API_KEY;
const oldWebhookSecret = process.env.KASHIER_WEBHOOK_SECRET;

function request(overrides: Partial<typeof data> = {}, tamper = false) {
    const payload = { ...data, ...overrides };
    const message = payload.signatureKeys.slice().sort()
        .map((key) => `${key}=${encodeURIComponent(String(payload[key as keyof typeof payload]))}`).join("&");
    const signature = createHmac("sha256", "test-payment-api-key").update(message).digest("hex");
    return new Request("https://graphood.com/api/webhooks/kashier", {
        method: "POST", headers: { "x-kashier-signature": signature },
        body: JSON.stringify({ platform: "kashier", event: "pay", data: tamper ? { ...payload, amount: 999 } : payload }),
    });
}

beforeEach(() => {
    jest.resetAllMocks();
    process.env.KASHIER_API_KEY = "test-payment-api-key";
    process.env.KASHIER_WEBHOOK_SECRET = "test-payment-api-key";
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    jest.spyOn(console, "info").mockImplementation(() => undefined);
    jest.mocked(createAdminClient).mockReturnValue({
        rpc,
        // Email preparation is independently best effort; avoid accessing a real DB.
        from: jest.fn(() => { throw new Error("Email data unavailable in this test"); }),
    } as unknown as ReturnType<typeof createAdminClient>);
    rpc.mockResolvedValue({ data: [{ event_id: eventId, is_duplicate: false, processed_at: null }], error: null });
    jest.mocked(getKashierWebhookOrder).mockResolvedValue({ id: orderId, amount: 200, currency: "EGP", status: "PENDING" });
    jest.mocked(provisionOrder).mockResolvedValue({
        subscription: { id: "subscription" }, tenant: { id: "tenant" }, membership: { id: "membership" }, isExisting: false,
    });
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => {
    if (oldApiKey === undefined) delete process.env.KASHIER_API_KEY;
    else process.env.KASHIER_API_KEY = oldApiKey;
    if (oldWebhookSecret === undefined) delete process.env.KASHIER_WEBHOOK_SECRET;
    else process.env.KASHIER_WEBHOOK_SECRET = oldWebhookSecret;
});

it("accepts a signed pay event with no sessionId, awaits provisioning, and stores only a payment receipt", async () => {
    expect((await POST(request())).status).toBe(200);
    expect(getKashierWebhookOrder).toHaveBeenCalledWith(orderId);
    expect(processKashierPayment).toHaveBeenCalledWith({ orderId, transactionRef: "TX-TEST", amount: 200, currency: "EGP", status: "SUCCESS" });
    expect(provisionOrder).toHaveBeenCalledWith({ orderId });
    expect(rpc).toHaveBeenLastCalledWith("mark_payment_webhook_event_processed", { p_event_id: eventId });
    expect(JSON.stringify(rpc.mock.calls)).not.toContain("do-not-persist");
    expect(jest.mocked(processKashierPayment).mock.invocationCallOrder[0]).toBeLessThan(jest.mocked(provisionOrder).mock.invocationCallOrder[0]);
});
it("rejects tampering before DB access", async () => {
    expect((await POST(request({}, true))).status).toBe(401);
    expect(getKashierWebhookOrder).not.toHaveBeenCalled();
    expect(provisionOrder).not.toHaveBeenCalled();
});
it("rejects a signed amount that does not match the merchant order", async () => {
    expect((await POST(request({ amount: 201 }))).status).toBe(422);
    expect(processKashierPayment).not.toHaveBeenCalled();
});
it("returns a configuration failure if the webhook secret is absent", async () => {
    delete process.env.KASHIER_WEBHOOK_SECRET;
    expect((await POST(request())).status).toBe(503);
    expect(getKashierWebhookOrder).not.toHaveBeenCalled();
});
it("acknowledges a processed duplicate without provisioning again", async () => {
    rpc.mockResolvedValueOnce({ data: [{ event_id: eventId, is_duplicate: true, processed_at: "2026-09-10T00:00:00Z" }], error: null });
    expect((await POST(request())).status).toBe(200);
    expect(processKashierPayment).not.toHaveBeenCalled();
    expect(provisionOrder).not.toHaveBeenCalled();
});
it("returns 500 when provisioning fails, records its stage, and retries an unfinished duplicate", async () => {
    jest.mocked(provisionOrder).mockRejectedValueOnce(new Error("RPC unavailable"));
    const response = await POST(request());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "WEBHOOK_PROCESSING_FAILED", stage: "provision-order" });
    expect(rpc).toHaveBeenCalledWith("mark_payment_webhook_event_failed", { p_event_id: eventId, p_error: "provision-order: RPC unavailable" });
    expect(rpc).not.toHaveBeenCalledWith("mark_payment_webhook_event_processed", expect.anything());
    rpc.mockResolvedValueOnce({ data: [{ event_id: eventId, is_duplicate: true, processed_at: null }], error: null });
    expect((await POST(request())).status).toBe(200);
    expect(provisionOrder).toHaveBeenCalledTimes(2);
});
it("does not fulfill FAILURE or PENDING events", async () => {
    expect((await POST(request({ status: "FAILURE" }))).status).toBe(200);
    expect(processKashierPayment).toHaveBeenCalledWith(expect.objectContaining({ status: "FAILED" }));
    expect(provisionOrder).not.toHaveBeenCalled();
    expect((await POST(request({ status: "PENDING" }))).status).toBe(200);
    expect(processKashierPayment).toHaveBeenCalledTimes(1);
});
it("does not downgrade an already paid order on a delayed failure", async () => {
    jest.mocked(getKashierWebhookOrder).mockResolvedValue({ id: orderId, amount: 200, currency: "EGP", status: "PAID" });
    expect((await POST(request({ status: "FAILURE" }))).status).toBe(200);
    expect(processKashierPayment).not.toHaveBeenCalled();
});
it("returns 404 for unknown orders and 500 for lookup errors", async () => {
    jest.mocked(getKashierWebhookOrder).mockResolvedValueOnce(null);
    expect((await POST(request())).status).toBe(404);
    jest.mocked(getKashierWebhookOrder).mockRejectedValueOnce(new Error("Database down"));
    expect((await POST(request())).status).toBe(500);
});
