import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

// https://developers.kashier.io/docs/webhooks#step-4-verify-the-signature
// These fields bind the payment, amount, currency, and outcome to the signature.
const requiredSignedKeys = [
    "amount", "currency", "merchantOrderId", "kashierOrderId",
    "status", "transactionId", "transactionResponseCode",
] as const;

export function verifyKashierWebhookSignature(
    data: Record<string, unknown>,
    supplied: string | null,
    paymentApiKey: string,
): boolean {
    if (!paymentApiKey || !supplied || !/^[a-f\d]{64}$/i.test(supplied)) return false;
    const keys = data.signatureKeys;
    if (!Array.isArray(keys) || keys.length > 50 ||
        !keys.every((key): key is string => typeof key === "string" && /^[a-zA-Z][a-zA-Z0-9]*$/.test(key)) ||
        new Set(keys).size !== keys.length ||
        !requiredSignedKeys.every((key) => keys.includes(key))) return false;

    const pairs: string[] = [];
    for (const key of [...keys].sort()) {
        const value = data[key];
        if (!Object.hasOwn(data, key) ||
            (typeof value !== "string" && typeof value !== "number") ||
            (typeof value === "number" && !Number.isFinite(value))) return false;
        // RFC3986 encoding matches Kashier's query-string.stringify example.
        let encoded: string;
        try {
            encoded = encodeURIComponent(String(value)).replace(/[!'()*]/g,
                (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
        } catch {
            return false;
        }
        pairs.push(`${key}=${encoded}`);
    }
    const expected = createHmac("sha256", paymentApiKey).update(pairs.join("&")).digest();
    return timingSafeEqual(expected, Buffer.from(supplied, "hex"));
}
