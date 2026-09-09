import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import { getTenantSitePage } from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";
import { defaultTenantSiteDocument } from "@/shared/lib/tenant-site/config";

export async function GET(
  _request: Request,
  context: { params: Promise<{ tenant: string }> },
) {
  const { tenant } = await context.params;
  if (!/^[a-z0-9-]{3,100}$/.test(tenant)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const record = await getTenantBySlug(supabase, tenant);
    if (!record || record.status !== "ACTIVE") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // The public API exposes only published_data; drafts remain behind RLS.
    const page = await getTenantSitePage(createAdminClient(), record.id);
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
