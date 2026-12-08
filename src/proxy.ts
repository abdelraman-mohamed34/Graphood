import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";

import { routing } from "@/i18n/routing";
import { sanitizeNextPath } from "@/shared/lib/auth/redirects";

// Initialize the locale middleware once and reuse it for every request.
const handleI18nRouting = createMiddleware(routing);

// Define the CORS methods and headers supported by the developer API.
const DEVELOPER_CORS_HEADERS = {
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, x-tenant-slug, X-tenant-slug",
} as const;

// List routes that can be accessed without authentication.
const PUBLIC_ROUTES = [
  "/",
  "/home",
  "/login",
  "/register",
  "/marketplace",
  "/about",
  "/contact",
  "/faq",
  "/refund-policy",
  "/invitations/accept",
  "/auth/callback",
  "/developer/docs",
  "/auth/reset-password/callback",
];

// Match known private pages so unknown URLs reach Next.js's 404 handler.
const PRIVATE_ROUTE_PATTERNS = [
  /^\/(?:workspaces|onboarding|reset-password|forgot_password)\/?$/,
  /^\/settings(?:\/[^/]+(?:\/_components\/profile)?)?\/?$/,
  /^\/admin(?:\/(?:systems(?:\/[^/]+\/review)?|staff|logs))?\/?$/,
  /^\/developer\/systems(?:\/[^/]+(?:\/(?:api-keys|coupons))?)?\/?$/,
  /^\/marketplace\/checkout\/[^/]+\/?$/,
  /^\/marketplace\/systems\/[^/]+\/get\/?$/,
  /^\/[^/]+\/dashboard(?:\/(?:quickview|help|subscription|settings|members(?:\/invite)?))?\/?$/,
  /^\/[^/]+\/edit(?:\/.*)?$/,
];

// Identify platform hosts that do not represent tenant sites.
const PLATFORM_HOSTS = new Set([
  "graphood.com",
  "www.graphood.com",
  "app.graphood.com",
  "localhost",
  "127.0.0.1",
]);

// Restrict tenant slugs to values safe for routing and headers.
const TENANT_SLUG_PATTERN = /^[a-z0-9-]+$/;

// Normalize a tenant slug and reject values that do not match the allowed format.
function normalizeTenantSlug(value: string | null) {
  const slug = value?.trim().toLowerCase() ?? "";
  return slug && TENANT_SLUG_PATTERN.test(slug) ? slug : null;
}

// Resolve the request hostname, including forwarded host headers.
function hostnameFromRequest(req: NextRequest) {
  const hostHeader = req.headers.get("host") || req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = hostHeader || req.nextUrl.hostname;
  return host
    .split(":")[0]
    .toLowerCase()
    .replace(/\.$/, "");
}

// Check whether a pathname is a public route or a nested path below it.
function matchesPublicRoute(pathname: string, route: string) {
  if (route === "/") return pathname === "/";
  return pathname === route || pathname.startsWith(`${route}/`);
}

// Remove a leading locale before matching internal application routes.
function removeLeadingLocale(pathname: string) {
  const firstSegment = pathname.split("/")[1];
  if (routing.locales.includes(firstSegment as (typeof routing.locales)[number])) {
    return pathname.slice(firstSegment.length + 1) || "/";
  }
  return pathname;
}

// Resolve the tenant from the subdomain, header, query string, or custom domain.
function tenantSlugFromHost(req: NextRequest) {
  const host = hostnameFromRequest(req);

  // Use the subdomain as the authoritative tenant identifier for storefront and iframe requests.
  if (!host || PLATFORM_HOSTS.has(host)) return null;

  if (host.endsWith(".localhost") || host.endsWith(".graphood.com")) {
    const suffix = host.endsWith(".localhost") ? ".localhost" : ".graphood.com";
    const slug = host.slice(0, -suffix.length);
    return slug && !slug.includes(".") ? normalizeTenantSlug(slug) : null;
  }

  const headerSlug = normalizeTenantSlug(
    req.headers.get("x-tenant-slug") || req.headers.get("X-tenant-slug"),
  );
  if (headerSlug) return headerSlug;

  const querySlug = normalizeTenantSlug(req.nextUrl.searchParams.get("tenantSlug"));
  if (querySlug) return querySlug;

  // Fall back to the full hostname for custom domains.
  return normalizeTenantSlug(host);
}
// Allow only local development origins for developer API CORS.
function isAllowedLocalhostOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);

    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.port === "3000" &&
      (url.hostname === "localhost" || url.hostname.endsWith(".localhost"))
    );
  } catch {
    return false;
  }
}

// Add developer API CORS headers and vary cached responses by origin.
function addDeveloperCorsHeaders(
  response: NextResponse,
  origin: string
): NextResponse {
  if (isAllowedLocalhostOrigin(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
  }

  for (const [name, value] of Object.entries(DEVELOPER_CORS_HEADERS)) {
    response.headers.set(name, value);
  }

  response.headers.append("Vary", "Origin");
  return response;
}

// Process requests in order: exceptions, tenant routing, APIs, locale routing, and auth.
export async function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // 1. Let the Kashier webhook reach its route handler without proxy mutations.
  if (pathname.replace(/\/+$/, "") === "/api/webhooks/kashier") {
    return NextResponse.next();
  }

  // 2. Prepare forwarded headers and resolve the tenant for this request.
  const requestHeaders = new Headers(req.headers);

  const isPlatformEditorRoute =
    PLATFORM_HOSTS.has(hostnameFromRequest(req)) &&
    removeLeadingLocale(pathname).startsWith("/site-editor/");

  const tenantSlug = isPlatformEditorRoute ? null : tenantSlugFromHost(req);

  if (tenantSlug) {
    requestHeaders.set("x-tenant-slug", tenantSlug);
  }

  // 3. Rewrite tenant storefront pages to the internal tenant route.
  if (tenantSlug && !pathname.startsWith("/api/")) {
    const rewriteUrl = req.nextUrl.clone();
    const tenantPath = removeLeadingLocale(pathname);
    const internalTenantPath = tenantPath === "/" ? "/__graphood_root__" : tenantPath;
    rewriteUrl.pathname = `/tenants/${encodeURIComponent(tenantSlug)}${internalTenantPath}`;

    return NextResponse.rewrite(rewriteUrl, { request: { headers: requestHeaders } });
  }

  // 4. Pass static assets through when no tenant rewrite is required.
  if (!tenantSlug && (pathname.startsWith("/_next/") || pathname.includes("."))) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // 5. Handle CORS and preflight requests for the developer API.
  if (pathname.startsWith("/api/developer")) {
    const origin = req.headers.get("origin") ?? "";

    if (req.method === "OPTIONS") {
      return addDeveloperCorsHeaders(
        new NextResponse(null, { status: 204 }),
        origin
      );
    }

    return addDeveloperCorsHeaders(
      NextResponse.next({ request: { headers: requestHeaders } }),
      origin
    );
  }

  // 6. Pass other API requests without running page authentication logic.
  if (pathname.startsWith("/api/")) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // 7. Resolve locale metadata and run the next-intl routing middleware.
  const locales = routing.locales;
  type Locale = (typeof locales)[number];

  const pathLocale = pathname.split("/")[1] as Locale;
  const isLocaleInPath = locales.includes(pathLocale);
  const cleanPath = isLocaleInPath ? removeLeadingLocale(pathname) : pathname;
  const locale = isLocaleInPath ? pathLocale : routing.defaultLocale;

  requestHeaders.set("x-graphood-locale", locale);
  requestHeaders.set("x-graphood-pathname", cleanPath);
  const localizedPath = `/${locale}${cleanPath === "/" ? "" : cleanPath}`;
  const requestedPath = `${localizedPath}${req.nextUrl.search}`;
  requestHeaders.set("x-graphood-next", requestedPath);

  const response = handleI18nRouting(new NextRequest(req, { headers: requestHeaders }));

  // 8. Redirect the legacy home URL to the canonical localized home URL.
  if (cleanPath === "/home") {
    return createRedirect(new URL(`/${locale}`, req.url), response, 308);
  }

  // 9. Run session checks only for known public and private application routes.
  const isPublic = PUBLIC_ROUTES.some((route) => matchesPublicRoute(cleanPath, route));
  const isPrivate = PRIVATE_ROUTE_PATTERNS.some((pattern) => pattern.test(cleanPath));

  if (!isPublic && !isPrivate) {
    return response;
  }

  // 10. Create a cookie-aware Supabase client for the remaining route checks.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            req.cookies.set(name, value)
          );

          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // 11. Read the current user and treat auth failures as an anonymous request.
  let user = null;

  try {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    user = authUser;
  } catch {
    user = null;
  }

  // 12. Redirect unauthenticated users to login while preserving the destination.
  if (!isPublic && !user) {
    const loginUrl = new URL(`/${locale}/login`, req.url);
    loginUrl.searchParams.set("next", requestedPath);

    return createRedirect(
      loginUrl,
      response
    );
  }

  // 13. Keep authenticated users out of login and registration pages.
  if (
    user &&
    (cleanPath === "/login" || cleanPath === "/register")
  ) {
    const next = sanitizeNextPath(
      req.nextUrl.searchParams.get("next"),
      `/${locale}/workspaces`,
    );

    return createRedirect(
      new URL(next, req.url),
      response
    );
  }

  // 14. Redirect authenticated users to their preferred profile locale when needed.
  if (user) {
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("preferred_language")
        .eq("id", user.id)
        .single();

      if (
        profile?.preferred_language &&
        locales.includes(profile.preferred_language as Locale) &&
        profile.preferred_language !== locale
      ) {
        return createRedirect(
          new URL(
            `/${profile.preferred_language}${cleanPath}`,
            req.url
          ),
          response
        );
      }
    } catch {
      // Profile lookup is optional and must not block the requested page.
    }
  }

  // 15. Redirect a system owner from the marketplace page to system management.
  const systemMatch = cleanPath.match(/^\/marketplace\/systems\/([^/]+)$/);

  if (systemMatch && user) {
    try {
      const systemId = systemMatch[1];

      const { data: system } = await supabase
        .from("systems")
        .select("owner_id")
        .eq("id", systemId)
        .single();

      if (system?.owner_id === user.id) {
        return createRedirect(
          new URL(
            `/${locale}/developer/systems/${systemId}`,
            req.url
          ),
          response
        );
      }
    } catch {
      // Ignore lookup errors and let the marketplace route handle the request.
    }
  }

  return response;
}

// Create a redirect while preserving cookies set by the locale/auth response.
function createRedirect(
  url: URL,
  originalResponse: NextResponse,
  status: 307 | 308 = 307,
) {
  const redirectResponse = NextResponse.redirect(url, status);

  for (const cookie of originalResponse.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }

  return redirectResponse;
}

// Apply the proxy to the root, localized pages, API routes, and non-Next paths.
export const config = {
  matcher: [
    "/",
    "/(ar|en)/:path*",
    "/api/:path*",
    "/((?!_vercel).*)",
  ],
};
