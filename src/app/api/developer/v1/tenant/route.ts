import { withDeveloperContext } from "@/shared/lib/api/developer/with-developer-context";
import { developerJson, developerJsonError } from "@/shared/lib/api/developer/response";
import { DeveloperApiErrorCodes } from "@/shared/lib/api/developer/errors";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getTenantById } from "@/shared/lib/supabase/services/tenants/get-tenant-by-id.service";
import { MOCK_TENANT } from "@/shared/lib/api/developer/sandbox";


export const GET = withDeveloperContext(
    async (context) => {
        if (context.mode === "sandbox") {
            return developerJson({
                tenant: {
                    id: MOCK_TENANT.id,
                    slug: MOCK_TENANT.slug,
                    status: MOCK_TENANT.status,
                    name: MOCK_TENANT.name,
                },
            });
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

        return developerJson({
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                status: tenant.status,
                name: tenant.name,
            },
        });
    }
);
