"use server";

import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import { publishTenantSite, updateTenantSiteDraft } from "@/shared/lib/supabase/services/tenant-site.service";
import { createAdminClient } from "@/shared/lib/supabase/admin";

import { requireMembership } from "../auth/requires/require-membership";
import { hasPermission } from "../auth/requires/require-permission";
import { requireUser } from "../auth/requires/require-user";

import { z } from "zod";

// Puck Data schema: passthrough, validated at render time
const puckDataSchema = z.object({
    content: z.array(z.any()),
    root: z.any().default({}),
    zones: z.any().optional(),
});

const siteContextSchema = z
    .object({
        tenantSlug: z.string().trim().toLowerCase().min(1).max(100),
        locale: z.enum(["ar", "en"]),
    })
    .strict();

type UpdateSiteDraftProps = {
    tenantSlug: string;
    locale: string;
    content: z.input<typeof puckDataSchema>;
};

export async function updateSiteDraftAction({
    tenantSlug,
    locale,
    content,
}: UpdateSiteDraftProps) {
    try {
        const context = siteContextSchema.parse({ tenantSlug, locale });
        const parsed = puckDataSchema.safeParse(content);

        if (!parsed.success) {
            return {
                success: false,
                message: "Invalid site data.",
            };
        }

        const { user, supabase } = await requireUser(context.locale);

        const tenant = await getTenantBySlug(supabase, context.tenantSlug);

        if (!tenant) {
            return {
                success: false,
                message: "Tenant not found.",
            };
        }

        const membership = await requireMembership({
            supabase,
            tenantSlug: context.tenantSlug,
            userId: user.id,
            redirectTo: `/${locale}/workspaces`,
        });

        if (!hasPermission(membership, "tenant.manage")) {
            return {
                success: false,
                message: "Unauthorized.",
            };
        }

        if (tenant.id !== membership.tenant_id) {
            return {
                success: false,
                message: "Unauthorized.",
            };
        }

        await updateTenantSiteDraft(createAdminClient(), membership.tenant_id, parsed.data, user.id);

        return {
            success: true,
            message: "Draft saved.",
        };
    } catch (error) {
        console.error("Site draft update error:", error);
        return {
            success: false,
            message: "Failed to save draft. Please try again.",
        };
    }
}

type PublishSiteProps = {
    tenantSlug: string;
    locale: string;
};

export async function publishSiteAction({ tenantSlug, locale }: PublishSiteProps) {
    try {
        const context = siteContextSchema.parse({ tenantSlug, locale });

        const { user, supabase } = await requireUser(context.locale);

        const tenant = await getTenantBySlug(supabase, context.tenantSlug);

        if (!tenant) {
            return {
                success: false,
                message: "Tenant not found.",
            };
        }

        const membership = await requireMembership({
            supabase,
            tenantSlug: context.tenantSlug,
            userId: user.id,
            redirectTo: `/${locale}/workspaces`,
        });

        if (!hasPermission(membership, "tenant.manage")) {
            return {
                success: false,
                message: "Unauthorized.",
            };
        }

        if (tenant.id !== membership.tenant_id) {
            return {
                success: false,
                message: "Unauthorized.",
            };
        }

        await publishTenantSite(createAdminClient(), membership.tenant_id, user.id);

        return {
            success: true,
            message: "Site published.",
        };
    } catch (error) {
        console.error("Site publish error:", error);
        return {
            success: false,
            message: "Failed to publish site. Please try again.",
        };
    }
}
