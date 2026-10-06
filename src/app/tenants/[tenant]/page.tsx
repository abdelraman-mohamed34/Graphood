import type { Metadata } from "next";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";

/**
 * First-party published storefront for a tenant host.
 *
 * `src/proxy.ts` rewrites `slug.graphood.com/*` (and `slug.localhost:3000/*`)
 * to `/tenants/{slug}/*`, and the sibling `[[...path]]/route.ts` proxies those
 * requests to the tenant's system deployment when one is configured
 * (`systems.base_launch_url`). This page is the fallback for the root path.
 */

type TenantSiteRouteProps = {
  params: Promise<{ tenant: string }>;
};

export const revalidate = 60;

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

  return (
    <main className="container mx-auto p-12">
      <h1 className="text-4xl font-bold mb-4">{record.name}</h1>
      <p className="text-muted-foreground">Welcome to {record.name}</p>
    </main>
  );
}
