"use client";

import type { Data } from "@puckeditor/core";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    updateSiteDraftAction,
    publishSiteAction,
    getSitePagesAction,
    getTenantEditorConfigAction,
    getTenantSiteDraftAction,
} from "@/shared/lib/actions/tenant-site.action";
import { useUser } from "../auth";
import { useLocale } from "next-intl";

export function useTenantSiteDraft(tenantSlug: string, path: string = "/") {
    const { user } = useUser();
    const locale = useLocale();

    return useQuery({
        queryKey: ["tenant-site-draft", user?.id, tenantSlug, path],
        enabled: Boolean(user?.id && tenantSlug),
        queryFn: async () => {
            const result = await getTenantSiteDraftAction({ tenantSlug, locale, path });
            if (!result.success) throw new Error(result.message);
            return result.data;
        },
    });
}

export function useUpdateSiteDraft() {
    const queryClient = useQueryClient();
    const { user } = useUser();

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
                queryKey: ["tenant-site-draft", user?.id, vars.tenantSlug, vars.path],
            });
        },
    });
}

export function usePublishSite() {
    const queryClient = useQueryClient();
    const { user } = useUser();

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
                queryKey: ["tenant-site-draft", user?.id, vars.tenantSlug, vars.path],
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
