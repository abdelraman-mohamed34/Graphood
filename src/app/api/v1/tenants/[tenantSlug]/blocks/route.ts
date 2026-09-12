import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchUser } from "@/shared/lib/supabase/services/auth/user/fetch-user.service";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import {
  getTenantBlockSchemaService,
  upsertTenantBlockSchemaService,
} from "@/shared/lib/supabase/services/tenants/tenant-block-registry.service";
import { getMembershipBySlug } from "@/shared/lib/supabase/services/memberships/get-membership.service";
import { hasPermission } from "@/shared/lib/auth/requires/require-permission";
import { resolveDeveloperContextAction } from "@/shared/lib/actions/developer/context/resolve-developer-context.action";
import { requireApiAccess } from "@/shared/lib/api/developer/guards/require-api-access";
import {
  blockSchemaRequestSchema,
  defaultGraphoodSiteSchema,
  parseGraphoodSiteSchema,
} from "@/shared/lib/tenant-site/schema-validation";

const tenantSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(100)
  .regex(/^[a-z0-9-]+$/);

const MAX_BODY_BYTES = 512 * 1024;
type RouteContext = { params: Promise<{ tenantSlug: string }> };
type AuthorizationResult =
  | { kind: "api" }
  | { kind: "user"; userId: string }
  | { kind: "error"; status: 401 | 403; message: string };

function invalidSlugResponse() {
  return NextResponse.json({ error: "Invalid tenant slug." }, { status: 400 });
}

async function resolveActiveTenant(tenantSlug: string) {
  const supabase = await createSupabaseServerClient();
  const tenant = await getTenantBySlug(supabase, tenantSlug);

  if (!tenant || tenant.status !== "ACTIVE") return null;
  return { supabase, tenant };
}

async function authorizeSchemaWrite(
  request: Request,
  tenantSlug: string,
  tenantId: string,
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
): Promise<AuthorizationResult> {
  const authorization = request.headers.get("authorization");

  if (authorization) {
    if (!authorization.startsWith("Bearer ")) {
      return { kind: "error", status: 401, message: "Invalid authorization scheme." };
    }

    const apiKey = authorization.slice(7).trim();
    try {
      const context = await resolveDeveloperContextAction({ apiKey, tenantSlug });
      requireApiAccess(context);
      if (context.tenantId !== tenantId) {
        return { kind: "error", status: 403, message: "The API key cannot access this tenant." };
      }
      return { kind: "api" };
    } catch {
      return { kind: "error", status: 401, message: "The API key is missing or invalid." };
    }
  }

  const user = await fetchUser(supabase);
  if (!user) return { kind: "error", status: 401, message: "Authentication is required." };

  const membership = await getMembershipBySlug({
    supabase,
    tenantSlug,
    userId: user.id,
  });

  if (
    !membership ||
    membership.tenant_id !== tenantId ||
    !hasPermission(membership, "tenant.manage")
  ) {
    return { kind: "error", status: 403, message: "Tenant management permission is required." };
  }

  return { kind: "user", userId: user.id };
}

export async function GET(_request: Request, context: RouteContext) {
  const { tenantSlug: rawTenantSlug } = await context.params;
  const parsedSlug = tenantSlugSchema.safeParse(rawTenantSlug);
  if (!parsedSlug.success) return invalidSlugResponse();

  try {
    const resolved = await resolveActiveTenant(parsedSlug.data);
    if (!resolved) return NextResponse.json({ error: "Tenant not found." }, { status: 404 });

    const record = await getTenantBlockSchemaService(resolved.supabase, resolved.tenant.id);
    const schema = record?.schema.length ? record.schema : defaultGraphoodSiteSchema;
    return NextResponse.json(
      {
        tenant: resolved.tenant.slug,
        schema,
        source: record?.schema.length ? "tenant" : "default",
        updatedAt: record?.updatedAt ?? null,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("Tenant block schema API read failed", { tenantSlug: parsedSlug.data, error });
    return NextResponse.json({ error: "Tenant block schema unavailable." }, { status: 502 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  const { tenantSlug: rawTenantSlug } = await context.params;
  const parsedSlug = tenantSlugSchema.safeParse(rawTenantSlug);
  if (!parsedSlug.success) return invalidSlugResponse();

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Schema payload is too large." }, { status: 413 });
  }

  try {
    const resolved = await resolveActiveTenant(parsedSlug.data);
    if (!resolved) return NextResponse.json({ error: "Tenant not found." }, { status: 404 });

    const authorization = await authorizeSchemaWrite(
      request,
      parsedSlug.data,
      resolved.tenant.id,
      resolved.supabase,
    );
    if (authorization.kind === "error") {
      return NextResponse.json({ error: authorization.message }, { status: authorization.status });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
    }

    if (new TextEncoder().encode(JSON.stringify(body)).byteLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Schema payload is too large." }, { status: 413 });
    }

    const parsedBody = blockSchemaRequestSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: "Invalid block schema.", issues: parsedBody.error.flatten() },
        { status: 400 },
      );
    }

    // The recursive Zod field schema intentionally uses ZodTypeAny. Re-parse
    // through the typed domain parser before crossing into the Supabase service
    // so the persisted value is a GraphoodSiteSchema, not an unknown record.
    const schema = parseGraphoodSiteSchema(parsedBody.data.schema);
    if (!schema) {
      return NextResponse.json({ error: "Invalid block schema." }, { status: 400 });
    }

    const record = await upsertTenantBlockSchemaService(createAdminClient(), {
      tenantId: resolved.tenant.id,
      schema,
      updatedBy: authorization.kind === "user" ? authorization.userId : null,
    });

    return NextResponse.json({
      tenant: resolved.tenant.slug,
      schema: record.schema,
      updatedAt: record.updatedAt,
    });
  } catch (error) {
    console.error("Tenant block schema API write failed", { tenantSlug: parsedSlug.data, error });
    return NextResponse.json({ error: "Tenant block schema could not be saved." }, { status: 500 });
  }
}
