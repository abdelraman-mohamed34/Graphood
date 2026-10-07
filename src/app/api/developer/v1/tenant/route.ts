import { withDeveloperContext } from "@/shared/lib/api/developer/with-developer-context";
import { developerJson, developerJsonError } from "@/shared/lib/api/developer/response";
import { DeveloperApiErrorCodes } from "@/shared/lib/api/developer/errors";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getTenantById } from "@/shared/lib/supabase/services/tenants/get-tenant-by-id.service";
import {
    getTenantSiteDraft,
    getTenantSitePublishedById,
} from "@/shared/lib/supabase/services/tenant-site.service";
import { MOCK_TENANT } from "@/shared/lib/api/developer/sandbox";

function toTenantPayload(tenant: {
    id: string;
    system_id: string | null;
    owner_id: string | null;
    subscription_id: string | null;
    name: string;
    slug: string;
    subdomain: string | null;
    status: string | null;
    logo_url: string | null;
    primary_color: string | null;
    email: string | null;
    phone: string | null;
    country: string | null;
    city: string | null;
    address: string | null;
    timezone: string | null;
    created_at: string | null;
    updated_at: string | null;
}) {
    const logoUrl = tenant.logo_url ?? null;
    const primaryColor = tenant.primary_color ?? null;

    return {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        status: tenant.status,
        systemId: tenant.system_id ?? null,
        ownerId: tenant.owner_id ?? null,
        subscriptionId: tenant.subscription_id ?? null,
        subdomain: tenant.subdomain ?? null,
        email: tenant.email ?? null,
        phone: tenant.phone ?? null,
        country: tenant.country ?? null,
        city: tenant.city ?? null,
        address: tenant.address ?? null,
        timezone: tenant.timezone ?? "UTC",
        logo_url: logoUrl,
        primary_color: primaryColor,
        brand_color: primaryColor,
        theme: {},
        settings: {},
        branding: {
            logoUrl,
            primaryColor,
            brandColor: primaryColor,
        },
        created_at: tenant.created_at ?? null,
        updated_at: tenant.updated_at ?? null,
    };
}


export const GET = withDeveloperContext(
    async (context) => {
        if (context.mode === "sandbox") {
            return developerJson({ tenant: {
                ...toTenantPayload({
                    id: MOCK_TENANT.id,
                    system_id: null,
                    owner_id: null,
                    subscription_id: null,
                    name: MOCK_TENANT.name,
                    slug: MOCK_TENANT.slug,
                    subdomain: null,
                    status: MOCK_TENANT.status,
                    logo_url: MOCK_TENANT.branding.logoUrl,
                    primary_color: MOCK_TENANT.branding.primaryColor,
                    email: MOCK_TENANT.email ?? null,
                    phone: MOCK_TENANT.phone ?? null,
                    country: MOCK_TENANT.country ?? null,
                    city: MOCK_TENANT.city ?? null,
                    address: null,
                    timezone: MOCK_TENANT.timezone ?? "UTC",
                    created_at: null,
                    updated_at: null,
                }),
                site: {
                    draft: null,
                    published: null,
                    hasPublishedSite: false,
                },
            } });
        }

        const supabase = await createAdminClient();

        const tenant = await getTenantById(
            context.tenantId,
            supabase
        );

        if (!tenant) {
            return developerJsonError(
                DeveloperApiErrorCodes.TENANT_NOT_FOUND,
                "Tenant not found",
                404
            );
        }

        if (tenant.status !== "ACTIVE") {
            return developerJsonError(
                DeveloperApiErrorCodes.TENANT_NOT_FOUND,
                "Tenant not found",
                404
            );
        }

        // Fetch tenant site data (draft + published)
        const [draftContent, publishedContent] = await Promise.all([
            getTenantSiteDraft(supabase, context.tenantId),
            getTenantSitePublishedById(supabase, context.tenantId),
        ]);

        const tenantPayload = toTenantPayload(tenant);

        return developerJson({
            tenant: {
                ...tenantPayload,
                site: {
                    draft: draftContent,
                    published: publishedContent,
                    hasPublishedSite: publishedContent !== null,
                },
            },
        });
    }
);
