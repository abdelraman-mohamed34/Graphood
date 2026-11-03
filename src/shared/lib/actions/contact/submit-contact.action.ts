"use server";

import { sendSystemEmail } from "@/shared/lib/email/send-system-email";
import { contactSchema } from "@/shared/lib/schemas/contact.schema";
import { headers } from "next/headers";
import { consumeRateLimit } from "@/shared/lib/security/rate-limit";

export async function submitContactAction(input: unknown) {
    const parsed = contactSchema.safeParse(input);
    if (!parsed.success || parsed.data.website) return { success: false as const, code: "INVALID" as const };
    const requestHeaders = await headers();
    const source = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim()
        ?? requestHeaders.get("x-real-ip")
        ?? "unknown";
    if (!consumeRateLimit(`contact:${source}`, 5, 60 * 60 * 1000)) {
        return { success: false as const, code: "RATE_LIMITED" as const };
    }
    const { fullName, email, phone, category, subject, message } = parsed.data;
    const result = await sendSystemEmail({
        to: "contact@graphood.com",
        event: "CONTACT_FEEDBACK",
        locale: "en",
        payload: { fullName, email, phone, category, subject, message },
    });
    if (!result.success) {
        console.error("Contact Resend Error:", result.error);
        return { success: false as const, code: "SEND_FAILED" as const };
    }
    return { success: true as const };
}
