import { redirect } from "next/navigation";
import { requireUser } from "@/shared/lib/auth/requires/require-user";
import { requireMembership } from "@/shared/lib/auth/requires/require-membership";
import { hasPermission } from "@/shared/lib/auth/requires/require-permission";
import { getTenantSitePage } from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";
import {
  emptyTenantSiteDocument,
  isTenantSiteDocument,
} from "@/shared/lib/tenant-site/types";
import { getTenantBlockSchemaAction } from "@/shared/lib/actions/tenants/get-tenant-block-schema.action";
import { getTenantProxyTargetBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-proxy-target-by-slug.service";
import SiteEditor from "../_components/site-editor";

type SiteEditorPageProps = {
  params: Promise<{ locale: string; tenant_slug: string }>;
};

export default async function SiteEditorPage({ params }: SiteEditorPageProps) {
  const { locale, tenant_slug } = await params;
  const { user, supabase } = await requireUser(locale);

  const membership = await requireMembership({
    supabase,
    tenantSlug: tenant_slug,
    userId: user.id,
    redirectTo: `/${locale}/workspaces?error=unauthorized`,
  });

  if (!hasPermission(membership, "tenant.manage")) {
    redirect(`/${locale}/${tenant_slug}/dashboard/quickview?error=unauthorized`);
  }

  const page = await getTenantSitePage(supabase, membership.tenant_id);
  const schema = await getTenantBlockSchemaAction(tenant_slug);
  const proxyTarget = await getTenantProxyTargetBySlug(supabase, tenant_slug);
  const initialData = isTenantSiteDocument(page?.draft_data)
    ? page.draft_data
    : isTenantSiteDocument(page?.published_data)
      ? page.published_data
      : emptyTenantSiteDocument;

  return (
    <SiteEditor
      locale={locale as "ar" | "en"}
      tenantSlug={tenant_slug}
      initialData={initialData}
      schema={schema}
      initialRevision={page?.revision ?? 0}
      previewUrl={proxyTarget.kind === "ready" ? proxyTarget.targetUrl : null}
    />
  );
}
