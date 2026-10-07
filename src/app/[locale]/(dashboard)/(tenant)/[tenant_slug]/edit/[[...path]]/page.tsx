"use client";

import config from "@/mock/puck/puck.config";
import type { Data } from "@puckeditor/core";
import { Puck, blocksPlugin, outlinePlugin } from "@puckeditor/core";
import { withDynamicConfig } from "@puckeditor/plugin-ai";
import { useParams } from "next/navigation";
import { useTenantSiteDraft, useUpdateSiteDraft, usePublishSite } from "@/shared/lib/hooks/tenants/use-tenant-site";
import { useLocale } from "next-intl";
import { toast } from "sonner";

const plugins = [blocksPlugin(), outlinePlugin()];

export default function EditPage() {
    const params = useParams();
    const locale = useLocale();
    const tenantSlug = params.tenant_slug as string;
    const path = Array.isArray(params.path) ? params.path.join("/") : (params.path as string) || "/";

    const { data: draftContent, isLoading } = useTenantSiteDraft(tenantSlug);
    const updateDraft = useUpdateSiteDraft();
    const publishSite = usePublishSite();

    const initialData: Data = (draftContent as Data) || { content: [], root: {} };
    const configWithDesignedComponents = withDynamicConfig(config, initialData);

    if (isLoading) {
        return (
            <div className="flex h-screen w-full items-center justify-center text-slate-100">
                Loading editor...
            </div>
        );
    }

    const handlePublish = async (data: Data) => {
        // Save draft first
        await updateDraft.mutateAsync({ tenantSlug, locale, content: data });
        // Then publish
        await publishSite.mutateAsync({ tenantSlug, locale });
        toast.success("Site published successfully");
    };

    return (
        <div className="puck-custom-theme h-screen w-full bg-slate-950 text-slate-100">
            <Puck
                plugins={plugins}
                data={initialData}
                config={configWithDesignedComponents}
                headerPath={path}
                onPublish={handlePublish}
            />
        </div>
    );
}
