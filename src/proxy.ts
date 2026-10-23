import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { sanitizeNextPath } from "@/shared/lib/auth/redirects";

const handleI18nRouting = createMiddleware(routing);

const DEVELOPER_CORS_HEADERS = {
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, x-tenant-slug, X-tenant-slug",
} as const;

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

// Match existing private pages, so an unknown URL reaches Next.js's 404 handler.
// Authentication and permission checks remain enforced by the route/action boundaries.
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

const PLATFORM_HOSTS = new Set([
  "graphood.com",
  "www.graphood.com",
  "app.graphood.com",
  "localhost",
  "127.0.0.1",
]);

const TENANT_SLUG_PATTERN = /^[a-z0-9-]+$/;

function normalizeTenantSlug(value: string | null) {
  const slug = value?.trim().toLowerCase() ?? "";
  return slug && TENANT_SLUG_PATTERN.test(slug) ? slug : null;
}

function hostnameFromRequest(req: NextRequest) {
  const hostHeader = req.headers.get("host") || req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = hostHeader || req.nextUrl.hostname;
  return host
    .split(":")[0]
    .toLowerCase()
    .replace(/\.$/, "");
}

function matchesPublicRoute(pathname: string, route: string) {
  if (route === "/") return pathname === "/";
  return pathname === route || pathname.startsWith(`${route}/`);
}

function removeLeadingLocale(pathname: string) {
  const firstSegment = pathname.split("/")[1];
  if (routing.locales.includes(firstSegment as (typeof routing.locales)[number])) {
    return pathname.slice(firstSegment.length + 1) || "/";
  }
  return pathname;
}

function tenantSlugFromHost(req: NextRequest) {
  const host = hostnameFromRequest(req);

  // The subdomain is authoritative for storefront and iframe requests.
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

  // Fallback for custom domains.
  return normalizeTenantSlug(host);
}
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

export async function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // 1. Kashier Webhook Exception
  if (pathname.replace(/\/+$/, "") === "/api/webhooks/kashier") {
    return NextResponse.next();
  }

  const requestHeaders = new Headers(req.headers);

  const isPlatformEditorRoute =
    PLATFORM_HOSTS.has(hostnameFromRequest(req)) &&
    removeLeadingLocale(pathname).startsWith("/site-editor/");

  const tenantSlug = isPlatformEditorRoute ? null : tenantSlugFromHost(req);

  if (tenantSlug) {
    requestHeaders.set("x-tenant-slug", tenantSlug);
  }

  if (tenantSlug && !pathname.startsWith("/api/")) {
    const rewriteUrl = req.nextUrl.clone();
    const tenantPath = removeLeadingLocale(pathname);
    rewriteUrl.pathname = `/tenants/${encodeURIComponent(tenantSlug)}${tenantPath === "/" ? "" : tenantPath}`;

    return NextResponse.rewrite(rewriteUrl, { request: { headers: requestHeaders } });
  }

  if (!tenantSlug && (pathname.startsWith("/_next/") || pathname.includes("."))) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Developer APIs Handling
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

  if (pathname.startsWith("/api/")) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // 5. i18n & Authentication Pipeline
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

  if (cleanPath === "/home") {
    return createRedirect(new URL(`/${locale}`, req.url), response, 308);
  }

  const isPublic = PUBLIC_ROUTES.some((route) => matchesPublicRoute(cleanPath, route));
  const isPrivate = PRIVATE_ROUTE_PATTERNS.some((pattern) => pattern.test(cleanPath));

  if (!isPublic && !isPrivate) {
    return response;
  }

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

  let user = null;

  try {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    user = authUser;
  } catch {
    user = null;
  }

  if (!isPublic && !user) {
    const loginUrl = new URL(`/${locale}/login`, req.url);
    loginUrl.searchParams.set("next", requestedPath);

    return createRedirect(
      loginUrl,
      response
    );
  }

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
      // ignore profile errors
    }
  }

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
      // ignore
    }
  }

  return response;
}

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

export const config = {
  matcher: [
    "/",
    "/(ar|en)/:path*",
    "/api/:path*",
    "/((?!_vercel).*)",
  ],
};
