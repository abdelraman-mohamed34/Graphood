import "server-only";

import { createAdminClient } from "../../admin";

/** Resolve only the merchant order ID covered by Kashier's signature. */
export async function getKashierWebhookOrder(orderId: string) {
    const { data, error } = await createAdminClient()
        .from("orders")
        .select("id, amount, currency, status")
        .eq("id", orderId)
        .maybeSingle();
    if (error) throw error;
    return data;
}
