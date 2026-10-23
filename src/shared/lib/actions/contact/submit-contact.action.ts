"use server";

import { sendSystemEmail } from "@/shared/lib/email/send-system-email";
import { contactSchema } from "@/shared/lib/schemas/contact.schema";

export async function submitContactAction(input: unknown) {
    const parsed = contactSchema.safeParse(input);
    if (!parsed.success || parsed.data.website) return { success: false as const, code: "INVALID" as const };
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
