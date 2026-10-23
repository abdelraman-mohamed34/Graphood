import { redirect } from "@/i18n/navigation";
import { headers } from "next/headers";
import { sanitizeNextPath } from "@/shared/lib/auth/redirects";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "@/shared/types/database.types";

export async function requireUser(
    locale?: string
): Promise<{ supabase: SupabaseClient<Database>; user: User }> {
    const supabase = await createSupabaseServerClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        const activeLocale = locale ?? "en";
        const requestHeaders = await headers();
        const next = sanitizeNextPath(
            requestHeaders.get("x-graphood-next"),
            `/${activeLocale}/marketplace`,
        );
        const query = new URLSearchParams({ next }).toString();

        redirect({
            href: `/${activeLocale}/login?${query}`,
            locale: activeLocale,
        });
        throw new Error("Redirecting to login");
    }

    return {
        supabase,
        user: user as User,
    };
}
