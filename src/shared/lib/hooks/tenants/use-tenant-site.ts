"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import { getTenantSiteDraft } from "@/shared/lib/supabase/services/tenant-site.service";
import { updateSiteDraftAction, publishSiteAction } from "@/shared/lib/actions/tenant-site.action";
import { createClient } from "@/shared/lib/supabase/client";

export function useTenantSiteDraft(tenantSlug: string) {
    const supabase = createClient();

    return useQuery({
        queryKey: ["tenant-site-draft", tenantSlug],
        queryFn: async () => {
            const tenant = await getTenantBySlug(supabase, tenantSlug);
            if (!tenant) return null;
            return getTenantSiteDraft(supabase, tenant.id);
        },
    });
}

export function useUpdateSiteDraft() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            tenantSlug,
            locale,
            content,
        }: {
            tenantSlug: string;
            locale: string;
            content: any;
        }) => {
            const result = await updateSiteDraftAction({ tenantSlug, locale, content });
            if (!result.success) throw new Error(result.message);
            return result;
        },
        onSuccess: (_, vars) => {
            queryClient.invalidateQueries({ queryKey: ["tenant-site-draft", vars.tenantSlug] });
        },
    });
}

export function usePublishSite() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            tenantSlug,
            locale,
        }: {
            tenantSlug: string;
            locale: string;
        }) => {
            const result = await publishSiteAction({ tenantSlug, locale });
            if (!result.success) throw new Error(result.message);
            return result;
        },
        onSuccess: (_, vars) => {
            queryClient.invalidateQueries({ queryKey: ["tenant-site-draft", vars.tenantSlug] });
        },
    });
}
