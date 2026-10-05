import type { Metadata } from "next";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import { getTenantSitePage } from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";
import { TenantSitePage } from "@/shared/lib/tenant-site/site-renderer";
import { isTenantSiteDocument, type TenantSiteDocument } from "@/shared/lib/tenant-site/types";

/**
 * First-party published storefront for a tenant host.
 *
 * `src/proxy.ts` rewrites `slug.graphood.com/*` (and `slug.localhost:3000/*`)
 * to `/tenants/{slug}/*`, and the sibling `[[...path]]/route.ts` proxies those
 * requests to the tenant's system deployment when one is configured
 * (`systems.base_launch_url`). This page is the fallback for the root path
 * when no external target is approved: it renders `published_data` through
 * the same `blockRegistry` components the editor canvas uses, so what the
 * tenant publishes is exactly what visitors see.
 */

type TenantSiteRouteProps = {
  params: Promise<{ tenant: string }>;
};

export const revalidate = 60;

function asSiteDocument(value: unknown): TenantSiteDocument | null {
  // `getTenantSitePage` types the column as TenantSiteDocument, but the row
  // comes straight from the database — re-check the shape before rendering it
  // so a malformed row degrades to the default storefront instead of throwing.
  return isTenantSiteDocument(value) ? value : null;
}

export async function generateMetadata({
  params,
}: TenantSiteRouteProps): Promise<Metadata> {
  const { tenant: rawTenant } = await params;
  const tenant = rawTenant.trim().toLowerCase();
  if (!/^[a-z0-9-]{3,100}$/.test(tenant)) return {};

  const record = await getTenantBySlug(createAdminClient(), tenant).catch(() => null);
  return record ? { title: record.name, description: record.name } : {};
}

export default async function TenantSiteRoute({ params }: TenantSiteRouteProps) {
  const { tenant: rawTenant } = await params;
  const tenant = rawTenant.trim().toLowerCase();
  if (!/^[a-z0-9-]{3,100}$/.test(tenant)) {
    return <main className="p-12 text-sm">Not found.</main>;
  }

  const admin = createAdminClient();
  const record = await getTenantBySlug(admin, tenant).catch(() => null);
  if (!record) {
    return <main className="p-12 text-sm">Not found.</main>;
  }
  if (record.status !== "ACTIVE") {
    return <main className="p-12 text-sm">This site is currently unavailable.</main>;
  }

  const page = await getTenantSitePage(admin, record.id).catch(() => null);
  const published = asSiteDocument(page?.published_data);

  return (
    <main>
      <TenantSitePage document={published} />
    </main>
  );
}
