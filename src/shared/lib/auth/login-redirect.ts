import { headers } from "next/headers";

import { sanitizeNextPath } from "@/shared/lib/auth/redirects";

export async function getLoginRedirectHref(locale: string): Promise<string> {
    const requestHeaders = await headers();
    const next = sanitizeNextPath(
        requestHeaders.get("x-graphood-next"),
        `/${locale}/marketplace`,
    );

    return `/${locale}/login?${new URLSearchParams({ next }).toString()}`;
}
