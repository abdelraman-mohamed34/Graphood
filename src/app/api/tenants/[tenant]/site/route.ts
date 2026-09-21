import { NextResponse } from "next/server";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import { getTenantSitePage } from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";
import { defaultTenantSiteDocument } from "@/shared/lib/tenant-site/config";

export async function GET(
  _request: Request,
  context: { params: Promise<{ tenant: string }> },
) {
  const { tenant: rawTenant } = await context.params;
  const tenant = rawTenant.trim().toLowerCase();
  if (!/^[a-z0-9-]{3,100}$/.test(tenant)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    // This public read is constrained to an active tenant and only returns
    // published content. Resolve it with the server-only client so a missing
    // anonymous RLS policy cannot turn a valid storefront into a false 404.
    const admin = createAdminClient();
    const record = await getTenantBySlug(admin, tenant);
    if (!record || record.status !== "ACTIVE") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // The public API exposes only published_data; drafts remain behind RLS.
    const page = await getTenantSitePage(admin, record.id);
    return NextResponse.json(
      {
        tenant: record.slug,
        data: page?.published_data ?? defaultTenantSiteDocument,
        publishedAt: page?.published_at ?? null,
      },
      {
        headers: {
          "cache-control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    console.error("Tenant site API failed", { tenant, error });
    return NextResponse.json({ error: "Tenant site unavailable" }, { status: 502 });
  }
}
