"use server";

import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import {
    publishTenantSitePage,
    updateTenantSiteDraft,
    getTenantSitePages,
    getTenantSiteDraft,
} from "@/shared/lib/supabase/services/tenant-site.service";
import { getSystemEditorConfig } from "@/shared/lib/supabase/services/systems/system-editor-config.service";
import { getSystemEditorBundleSignedUrl } from "@/shared/lib/supabase/services/storage/system-editor-bundle.service";
import { createAdminClient } from "@/shared/lib/supabase/admin";

import { requireMembership } from "../auth/requires/require-membership";
import { hasPermission } from "../auth/requires/require-permission";
import { requireUser } from "../auth/requires/require-user";

import { z } from "zod";
import type { Data } from "@puckeditor/core";

const MAX_SITE_DATA_BYTES = 512 * 1024;

const puckDataSchema = z.object({
    content: z.array(z.unknown()).max(200),
    root: z.unknown().default({}),
    zones: z.unknown().optional(),
});

const siteContextSchema = z
    .object({
        tenantSlug: z.string().trim().toLowerCase().min(1).max(100),
        locale: z.enum(["ar", "en"]),
        path: z.string().max(200).regex(/^\/[a-z0-9/_-]*$/).default("/"),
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

        if (JSON.stringify(parsed.data).length > MAX_SITE_DATA_BYTES) {
            return { success: false, message: "Site data is too large." };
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
            parsed.data as Data,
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

type GetTenantSiteDraftProps = {
    tenantSlug: string;
    locale: string;
    path?: string;
};

export async function getTenantSiteDraftAction({
    tenantSlug,
    locale,
    path = "/",
}: GetTenantSiteDraftProps) {
    try {
        const context = siteContextSchema.parse({ tenantSlug, locale, path });
        const { user, supabase } = await requireUser(context.locale);
        const tenant = await getTenantBySlug(supabase, context.tenantSlug);
        if (!tenant) return { success: false as const, message: "Tenant not found.", data: null };

        const membership = await requireMembership({
            supabase,
            tenantSlug: context.tenantSlug,
            userId: user.id,
            redirectTo: `/${context.locale}/workspaces`,
        });
        if (tenant.id !== membership.tenant_id || !hasPermission(membership, "dashboard.read")) {
            return { success: false as const, message: "Unauthorized.", data: null };
        }

        const data = await getTenantSiteDraft(createAdminClient(), membership.tenant_id, context.path);
        return { success: true as const, data };
    } catch (error) {
        console.error("Get site draft error:", error);
        return { success: false as const, message: "Failed to fetch draft.", data: null };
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

        const admin = createAdminClient();
        const config = await getSystemEditorConfig(admin, tenant.system_id);
        const { data: system, error: systemError } = await admin
            .from("systems")
            .select("base_launch_url")
            .eq("id", tenant.system_id)
            .single();

        if (systemError) throw systemError;

        let previewUrl: string | null = null;
        if (system?.base_launch_url) {
            const target = new URL(system.base_launch_url);
            const allowedHosts = (process.env.PREVIEW_ALLOWED_HOSTS ?? "vercel.app,graphood.com")
                .split(",")
                .map((host) => host.trim().toLowerCase())
                .filter(Boolean);
            const isAllowedHost = allowedHosts.some((host) =>
                target.hostname === host || target.hostname.endsWith(`.${host}`),
            );
            if (target.protocol !== "https:" || !isAllowedHost) {
                return { success: false, message: "Preview origin is not approved.", data: null };
            }
            target.pathname = "/site-editor-test/preview";
            target.search = `?tenantSlug=${encodeURIComponent(context.tenantSlug)}`;
            previewUrl = target.toString();
        }

        // Storage paths are intentionally kept private in the manifest. Resolve
        // the trusted bundle to a short-lived signed URL only for the authorized
        // tenant editor request; never expose the service-role client or bucket
        // credentials to the browser.
        let clientConfig: typeof config = config;
        if (config.editorBundle) {
            try {
                const signedBundle = await getSystemEditorBundleSignedUrl(admin, tenant.system_id);
                clientConfig = {
                    ...config,
                    editorBundle: {
                        ...config.editorBundle,
                        bundleUrl: signedBundle.url,
                        cssUrls: signedBundle.cssUrls,
                    },
                } as typeof config;
            } catch (error) {
                // A missing/expired bundle should leave the manifest editor
                // usable. The client will fall back when no bundle URL exists.
                console.warn("Tenant editor bundle URL unavailable:", error);
            }
        }

        return { success: true, data: clientConfig, previewUrl };
    } catch (error) {
        console.error("Get tenant editor config error:", error);
        return { success: false, message: "Failed to fetch editor config.", data: null };
    }
}
