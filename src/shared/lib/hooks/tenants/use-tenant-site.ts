"use client";

import type { Data } from "@puckeditor/core";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import { getTenantSiteDraft } from "@/shared/lib/supabase/services/tenant-site.service";
import {
    updateSiteDraftAction,
    publishSiteAction,
    getSitePagesAction,
    getTenantEditorConfigAction,
} from "@/shared/lib/actions/tenant-site.action";
import { createClient } from "@/shared/lib/supabase/client";

export function useTenantSiteDraft(tenantSlug: string, path: string = "/") {
    const supabase = createClient();

    return useQuery({
        queryKey: ["tenant-site-draft", tenantSlug, path],
        queryFn: async () => {
            const tenant = await getTenantBySlug(supabase, tenantSlug);
            if (!tenant) return null;
            return getTenantSiteDraft(supabase, tenant.id, path);
        },
    });
}

export function useUpdateSiteDraft() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            tenantSlug,
            locale,
            path = "/",
            content,
        }: {
            tenantSlug: string;
            locale: string;
            path?: string;
            content: Data;
        }) => {
            const result = await updateSiteDraftAction({ tenantSlug, locale, path, content });
            if (!result.success) throw new Error(result.message);
            return result;
        },
        onSuccess: (_, vars) => {
            queryClient.invalidateQueries({
                queryKey: ["tenant-site-draft", vars.tenantSlug, vars.path],
            });
        },
    });
}

export function usePublishSite() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            tenantSlug,
            locale,
            path = "/",
        }: {
            tenantSlug: string;
            locale: string;
            path?: string;
        }) => {
            const result = await publishSiteAction({ tenantSlug, locale, path });
            if (!result.success) throw new Error(result.message);
            return result;
        },
        onSuccess: (_, vars) => {
            queryClient.invalidateQueries({
                queryKey: ["tenant-site-draft", vars.tenantSlug, vars.path],
            });
            queryClient.invalidateQueries({
                queryKey: ["tenant-site-pages", vars.tenantSlug],
            });
        },
    });
}

export function useTenantSitePages(tenantSlug: string, locale: string) {
    return useQuery({
        queryKey: ["tenant-site-pages", tenantSlug],
        queryFn: async () => {
            const result = await getSitePagesAction({ tenantSlug, locale });
            if (!result.success) throw new Error(result.message);
            return result.data;
        },
    });
}

export function useTenantEditorConfig(tenantSlug: string, locale: string) {
    return useQuery({
        queryKey: ["tenant-editor-config", tenantSlug],
        queryFn: async () => {
            const result = await getTenantEditorConfigAction({ tenantSlug, locale });
            if (!result.success || !result.data) throw new Error(result.message);
            return { ...result.data, previewUrl: result.previewUrl ?? null };
        },
        enabled: Boolean(tenantSlug && locale),
        staleTime: 5 * 60 * 1000,
    });
}
