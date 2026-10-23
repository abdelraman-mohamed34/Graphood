const INTERNAL_ORIGIN = "https://graphood.invalid";

export function sanitizeNextPath(
    candidate: string | null | undefined,
    fallback: string,
): string {
    if (!candidate || candidate.length > 2048 || !candidate.startsWith("/")) {
        return fallback;
    }

    if (candidate.startsWith("//") || candidate.includes("\\") || /[\u0000-\u001f]/.test(candidate)) {
        return fallback;
    }

    try {
        const url = new URL(candidate, INTERNAL_ORIGIN);
        const decodedPathname = decodeURIComponent(url.pathname);

        if (
            url.origin !== INTERNAL_ORIGIN ||
            decodedPathname.startsWith("//") ||
            decodedPathname.includes("\\") ||
            /(?:^|\/)(?:login|register)(?:\/|$)/i.test(decodedPathname)
        ) {
            return fallback;
        }

        return `${url.pathname}${url.search}${url.hash}`;
    } catch {
        return fallback;
    }
}

export function removeLocalePrefix(path: string): string {
    return path.replace(/^\/(?:ar|en)(?=\/|$)/, "") || "/";
}
