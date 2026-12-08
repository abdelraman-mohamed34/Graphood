import type { Metadata } from "next";
import Link from "next/link";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import { getTenantSitePublishedPage } from "@/shared/lib/supabase/services/tenant-site.service";

/**
 * First-party published storefront for a tenant host.
 *
 * `src/proxy.ts` rewrites `slug.graphood.com/*` (and `slug.localhost:3000/*`)
 * to `/tenants/{slug}/*`, and the sibling `[[...path]]/route.ts` proxies those
 * requests to the tenant's system deployment when one is configured
 * (`systems.base_launch_url`). The proxy uses a reserved internal root segment
 * so the tenant root is handled by that upstream proxy as well.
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

  // Get published content
  const publishedPage = await getTenantSitePublishedPage(admin, tenant, "/").catch(() => null);
  const publishedContent = publishedPage?.content ?? null;

  if (!publishedContent) {
    return (
      <main className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center p-8 bg-white rounded-lg shadow-md max-w-md">
          <div className="mb-4 inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100">
            <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Content Not Found</h1>
          <p className="text-gray-600 mb-6">No published content found for this tenant</p>
          <Link
            href="/"
            className="inline-block px-6 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors"
          >
            Go Back
          </Link>
        </div>
      </main>
    );
  }

  // Published storefront rendering belongs to the tenant's system deployment.
  // Graphood only owns the editor shell and does not render system components.
  return (
    <main className="min-h-screen p-12 text-sm">
      Published content is available for the configured system renderer.
    </main>
  );
}
