"use server";

import { requireUser } from "@/shared/lib/auth/requires/require-user";
import { sendSystemEmail } from "@/shared/lib/email/send-system-email";
import { consumeRateLimit } from "@/shared/lib/security/rate-limit";

export async function sendWelcomeEmailAction(locale: "ar" | "en" = "en") {
    try {
        const { user } = await requireUser(locale);
        if (!user.email) {
            return { success: false as const, error: "missingEmail" };
        }
        if (!consumeRateLimit(`welcome:${user.id}`, 3, 60 * 60 * 1000)) {
            return { success: false as const, error: "rateLimited" };
        }

        return await sendSystemEmail({
            to: user.email,
            event: "WELCOME_USER",
            locale,
            payload: {
                name: user.user_metadata?.full_name ?? user.email.split("@")[0],
                loginUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/${locale}/login`,
            },
        });
    } catch (error) {
        console.error("Welcome email dispatch failed:", error);
        return { success: false as const, error };
    }
}
