import { NextResponse } from "next/server";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getTenantProxyTargetBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-proxy-target-by-slug.service";

const SAFE_REQUEST_HEADERS = ["accept", "accept-encoding", "accept-language", "cache-control", "content-type", "user-agent"];
const BODY_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const MAX_PROXY_BODY_BYTES = 2 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 10_000;

function validateTargetUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".vercel.app") || url.hostname === "vercel.app") return null;
    url.search = "";
    return url;
  } catch {
    return null;
  }
}

function requestHostname(request: Request) {
  const value = request.headers.get("host")
    ?? (process.env.TRUST_PROXY_HEADERS === "true"
      ? request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
      : null);

  return value?.toLowerCase().replace(/\.$/, "") ?? null;
}

async function readLimitedBody(request: Request): Promise<ArrayBuffer | undefined> {
  if (!BODY_METHODS.has(request.method) || !request.body) return undefined;
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_PROXY_BODY_BYTES) throw new Error("requestBodyTooLarge");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_PROXY_BODY_BYTES) throw new Error("requestBodyTooLarge");
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body.buffer;
}

function upstreamHeaders(request: Request, tenantSlug: string) {
  const headers = new Headers();
  for (const name of SAFE_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("x-tenant-slug", tenantSlug);

  // Do not forward Host: fetch must use the approved Vercel host to make the
  // upstream connection. Preserve the original public host as forwarding
  // context instead, alongside the server-generated tenant slug.
  const originalHost = requestHostname(request);
  if (originalHost) {
    headers.set("x-forwarded-host", originalHost);
    headers.set("x-graphood-original-host", originalHost);
  }

  return headers;
}

function rewriteLocation(value: string | null, target: URL, request: Request) {
  if (!value) return null;
  try {
    const location = new URL(value, target);
    if (location.origin !== target.origin) return value;
    const incoming = new URL(request.url);
    return `${incoming.origin}${location.pathname}${location.search}${location.hash}`;
  } catch {
    return value;
  }
}

async function proxyTenantRequest(request: Request, context: { params: Promise<{ tenant: string; path?: string[] }> }) {
  const { tenant, path: routePath = [] } = await context.params;
  // The proxy uses a reserved internal segment so the tenant root reaches this catch-all route.
  const path = routePath.length === 1 && routePath[0] === "__graphood_root__"
    ? []
    : routePath;
  let record: Awaited<ReturnType<typeof getTenantProxyTargetBySlug>>;

  try {
    // Public storefront resolution must not depend on a production RLS policy
    // being present on an anonymous SSR client. This server-only route keeps
    // the result constrained to an ACTIVE tenant and approved target URL.
    record = await getTenantProxyTargetBySlug(createAdminClient(), tenant);
  } catch (error) {
    console.error("Tenant proxy resolution failed", {
      tenant,
      reason: "lookup-failed",
      error,
    });
    return new NextResponse("Tenant website unavailable", { status: 502 });
  }

  if (record.kind === "tenant-not-found" || record.kind === "tenant-inactive") {
    console.warn("Tenant proxy target rejected", { tenant, reason: record.kind });
    return new NextResponse("Not found", { status: 404 });
  }

  if (record.kind === "system-not-found") {
    console.warn("Tenant proxy target rejected", {
      tenant,
      tenantId: record.tenantId,
      reason: record.kind,
    });
    return new NextResponse("Tenant website is not configured", { status: 502 });
  }

  // No fallback rendering - just return error if target is missing
  if (record.kind === "target-missing") {
    console.warn("Tenant proxy target rejected", {
      tenant,
      tenantId: record.tenantId,
      reason: record.kind,
    });
    return new NextResponse("Tenant website is not configured", { status: 502 });
  }

  const target = validateTargetUrl(record.targetUrl);
  if (!target) {
    console.error("Tenant proxy target rejected", { tenant, reason: "missing-or-unapproved-target" });
    return new NextResponse("Tenant website is not configured", { status: 502 });
  }

  target.pathname = `/${path.map((segment) => encodeURIComponent(segment)).join("/")}`;
  const incoming = new URL(request.url);
  target.search = incoming.search;
  // Vercel may not preserve custom request headers between independent
  // deployments. This is a server-generated fallback, not client authority.
  target.searchParams.set("tenantSlug", record.slug);
  let body: ArrayBuffer | undefined;
  try {
    body = await readLimitedBody(request);
  } catch (error) {
    if (error instanceof Error && error.message === "requestBodyTooLarge") {
      return new NextResponse("Request body too large", { status: 413 });
    }
    return new NextResponse("Invalid request body", { status: 400 });
  }
  let upstream: Response;
  try {
    console.info("Tenant upstream request", {
      tenant: record.slug,
      path: incoming.pathname,
      originalHost: requestHostname(request),
      upstreamHost: target.hostname,
    });
    upstream = await fetch(target, { method: request.method, headers: upstreamHeaders(request, tenant), body, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  } catch (error) {
    console.error("Tenant upstream request failed", { tenant, target: target.origin, error });
    return new NextResponse("Tenant website unavailable", { status: 502 });
  }
  const responseHeaders = new Headers();
  for (const name of ["cache-control", "content-type", "etag", "last-modified", "vary"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  responseHeaders.set("content-security-policy", "frame-ancestors https://app.graphood.com https://graphood.com https://www.graphood.com http://localhost:3000 http://127.0.0.1:3000;");
  const location = rewriteLocation(upstream.headers.get("location"), target, request);
  if (location) responseHeaders.set("location", location);
  return new NextResponse(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers: responseHeaders });
}

export async function GET(request: Request, context: { params: Promise<{ tenant: string; path?: string[] }> }) {
  return proxyTenantRequest(request, context);
}

export async function HEAD(request: Request, context: { params: Promise<{ tenant: string; path?: string[] }> }) {
  return proxyTenantRequest(request, context);
}

export async function POST(request: Request, context: { params: Promise<{ tenant: string; path?: string[] }> }) {
  return proxyTenantRequest(request, context);
}

export async function PUT(request: Request, context: { params: Promise<{ tenant: string; path?: string[] }> }) {
  return proxyTenantRequest(request, context);
}

export async function PATCH(request: Request, context: { params: Promise<{ tenant: string; path?: string[] }> }) {
  return proxyTenantRequest(request, context);
}

export async function DELETE(request: Request, context: { params: Promise<{ tenant: string; path?: string[] }> }) {
  return proxyTenantRequest(request, context);
}

export async function OPTIONS(request: Request, context: { params: Promise<{ tenant: string; path?: string[] }> }) {
  return proxyTenantRequest(request, context);
}
