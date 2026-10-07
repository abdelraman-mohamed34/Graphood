"use server";

import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import {
    publishTenantSitePage,
    updateTenantSiteDraft,
    getTenantSitePages,
} from "@/shared/lib/supabase/services/tenant-site.service";
import { getSystemEditorConfig } from "@/shared/lib/supabase/services/systems/system-editor-config.service";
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
        path: z.string().regex(/^\/[a-z0-9/_-]*$/).default("/"),
    })
    .strict();

type UpdateSiteDraftProps = {
    tenantSlug: string;
    locale: string;
    path?: string;
    content: z.input<typeof puckDataSchema>;
};

export async function updateSiteDraftAction({
    tenantSlug,
    locale,
    path = "/",
    content,
}: UpdateSiteDraftProps) {
    try {
        const context = siteContextSchema.parse({ tenantSlug, locale, path });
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

        await updateTenantSiteDraft(
            createAdminClient(),
            membership.tenant_id,
            context.path,
            parsed.data,
            user.id,
        );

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
    path?: string;
};

export async function publishSiteAction({ tenantSlug, locale, path = "/" }: PublishSiteProps) {
    try {
        const context = siteContextSchema.parse({ tenantSlug, locale, path });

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

        await publishTenantSitePage(createAdminClient(), membership.tenant_id, context.path, user.id);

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

type GetSitePagesProps = {
    tenantSlug: string;
    locale: string;
};

export async function getSitePagesAction({ tenantSlug, locale }: GetSitePagesProps) {
    try {
        const context = z
            .object({
                tenantSlug: z.string().trim().toLowerCase().min(1).max(100),
                locale: z.enum(["ar", "en"]),
            })
            .parse({ tenantSlug, locale });

        const { user, supabase } = await requireUser(context.locale);

        const tenant = await getTenantBySlug(supabase, context.tenantSlug);

        if (!tenant) {
            return {
                success: false,
                message: "Tenant not found.",
                data: [],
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
                data: [],
            };
        }

        const pages = await getTenantSitePages(createAdminClient(), membership.tenant_id);

        return {
            success: true,
            data: pages,
        };
    } catch (error) {
        console.error("Get site pages error:", error);
        return {
            success: false,
            message: "Failed to fetch pages.",
            data: [],
        };
    }
}

type GetTenantEditorConfigProps = {
    tenantSlug: string;
    locale: string;
};

export async function getTenantEditorConfigAction({
    tenantSlug,
    locale,
}: GetTenantEditorConfigProps) {
    try {
        const context = z
            .object({
                tenantSlug: z.string().trim().toLowerCase().min(1).max(100),
                locale: z.enum(["ar", "en"]),
            })
            .parse({ tenantSlug, locale });

        const { user, supabase } = await requireUser(context.locale);
        const tenant = await getTenantBySlug(supabase, context.tenantSlug);

        if (!tenant) {
            return { success: false, message: "Tenant not found.", data: null };
        }

        const membership = await requireMembership({
            supabase,
            tenantSlug: context.tenantSlug,
            userId: user.id,
            redirectTo: `/${locale}/workspaces`,
        });

        if (tenant.id !== membership.tenant_id || !hasPermission(membership, "dashboard.read")) {
            return { success: false, message: "Unauthorized.", data: null };
        }

        const config = await getSystemEditorConfig(createAdminClient(), tenant.system_id);
        return { success: true, data: config };
    } catch (error) {
        console.error("Get tenant editor config error:", error);
        return { success: false, message: "Failed to fetch editor config.", data: null };
    }
}
