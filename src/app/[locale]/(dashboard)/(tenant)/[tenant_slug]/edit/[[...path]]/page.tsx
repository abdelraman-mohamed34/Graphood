"use client";

import { buildPuckConfig } from "@/mock/puck/puck.config";
import type { Data } from "@puckeditor/core";
import { Puck, blocksPlugin, outlinePlugin, type Config } from "@puckeditor/core";
import { withDynamicConfig } from "@puckeditor/plugin-ai";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
    useTenantSiteDraft,
    useUpdateSiteDraft,
    usePublishSite,
    useTenantSitePages,
    useTenantEditorConfig,
} from "@/shared/lib/hooks/tenants/use-tenant-site";
import { useLocale } from "next-intl";
import { toast } from "sonner";
import {
    getEditorBundleDescriptor,
    loadEditorBundle,
} from "@/shared/lib/editor/load-editor-bundle";

const plugins = [blocksPlugin(), outlinePlugin()];

function dedupeItemIds(items: Data["content"], seenIds: Set<string>): Data["content"] {
    return items.map((item) => {
        const currentId = item.props?.id;
        if (currentId && !seenIds.has(currentId)) {
            seenIds.add(currentId);
            return item;
        }
        const newId = `${item.type}-${crypto.randomUUID()}`;
        seenIds.add(newId);
        return { ...item, props: { ...item.props, id: newId } };
    });
}

function sanitizePuckData(data: Data, allowedTypes?: ReadonlySet<string>): Data {
    const seenIds = new Set<string>();
    const content = dedupeItemIds(
        Array.isArray(data.content)
            ? data.content.filter((item) => Boolean(item) && (!allowedTypes || allowedTypes.has(item.type)))
            : [],
        seenIds,
    );
    const zones = data.zones
        ? Object.fromEntries(
            Object.entries(data.zones).map(([zoneId, items]) => [
                zoneId,
                dedupeItemIds(
                    Array.isArray(items)
                        ? items.filter((item) => Boolean(item) && (!allowedTypes || allowedTypes.has(item.type)))
                        : [],
                    seenIds,
                ),
            ]),
        )
        : undefined;

    return { ...data, content, zones, root: data.root ?? {} };
}

export default function EditPage() {
    const params = useParams();
    const router = useRouter();
    const locale = useLocale();
    const tenantSlug = params.tenant_slug as string;
    const pathSegments = Array.isArray(params.path) ? params.path : params.path ? [params.path] : [];
    const currentPath = pathSegments.length > 0 ? `/${pathSegments.join("/")}` : "/";

    const { data: draftContent, isLoading } = useTenantSiteDraft(tenantSlug, currentPath);
    const { data: pages = [] } = useTenantSitePages(tenantSlug, locale);
    const { data: editorConfig, isLoading: isEditorConfigLoading } = useTenantEditorConfig(tenantSlug, locale);
    const updateDraft = useUpdateSiteDraft();
    const publishSite = usePublishSite();
    const previewRef = useRef<HTMLIFrameElement>(null);
    const [loadedBundle, setLoadedBundle] = useState<{
        key: string;
        config: Config | null;
    } | null>(null);

    const bundleDescriptor = useMemo(
        () => getEditorBundleDescriptor(editorConfig),
        [editorConfig],
    );
    const bundleKey = bundleDescriptor
        ? [
            bundleDescriptor.bundleUrl,
            bundleDescriptor.url,
            bundleDescriptor.storagePath,
            bundleDescriptor.kind,
            bundleDescriptor.globalName,
            bundleDescriptor.version,
            bundleDescriptor.integrity,
            bundleDescriptor.integrityHash,
            bundleDescriptor.editorApiVersion,
            bundleDescriptor.puckVersion,
        ].join("|")
        : null;

    useEffect(() => {
        let cancelled = false;

        if (!bundleDescriptor) {
            return () => {
                cancelled = true;
            };
        }

        void loadEditorBundle(bundleDescriptor).then((remote) => {
            if (cancelled) return;
            setLoadedBundle({ key: bundleKey ?? "", config: remote?.config ?? null });
        });

        return () => {
            cancelled = true;
        };
    }, [bundleKey, bundleDescriptor]);

    const remoteConfig = loadedBundle?.key === bundleKey ? loadedBundle.config : null;
    const isBundleLoading = Boolean(bundleDescriptor && loadedBundle?.key !== bundleKey);
    const bundleLoadFailed = Boolean(bundleDescriptor && loadedBundle?.key === bundleKey && !remoteConfig);

    const systemConfig = editorConfig
        ? (remoteConfig ?? buildPuckConfig(editorConfig))
        : null;
    const allowedTypes = systemConfig ? new Set(Object.keys(systemConfig.components)) : undefined;
    const initialData: Data = sanitizePuckData(
        (draftContent as Data) || { content: [], root: {} },
        allowedTypes,
    );
    const configWithDesignedComponents = systemConfig
        ? withDynamicConfig(systemConfig, initialData)
        : null;

    const previewUrl = editorConfig?.previewUrl ?? null;
    const previewOrigin = previewUrl ? new URL(previewUrl).origin : null;

    const sendPreviewUpdate = (data: Data) => {
        if (!previewOrigin || !previewRef.current?.contentWindow) return;
        previewRef.current.contentWindow.postMessage(
            { type: "PUCK_PREVIEW_UPDATE", data },
            previewOrigin,
        );
    };

    useEffect(() => {
        sendPreviewUpdate(initialData);
        // The iframe is intentionally the system-owned renderer. Graphood only
        // sends the serializable Puck document to it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [previewOrigin, currentPath]);

    if (isLoading || isEditorConfigLoading || isBundleLoading) {
        return (
            <div className="flex h-screen w-full items-center justify-center text-slate-100">
                Loading editor...
            </div>
        );
    }

    if (!editorConfig || Object.keys(editorConfig.components).length === 0 || !configWithDesignedComponents) {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-slate-950 p-6 text-center text-slate-100">
                <div className="max-w-lg space-y-3">
                    <h1 className="text-xl font-semibold">Editor configuration is unavailable</h1>
                    <p className="text-sm text-slate-300">
                        This system has no valid editor blocks registered. Register the system editor configuration, then reload this page.
                    </p>
                </div>
            </div>
        );
    }

    const handlePublish = async (data: Data) => {
        try {
            // Save draft first
            await updateDraft.mutateAsync({ tenantSlug, locale, path: currentPath, content: data });
            // Then publish
            await publishSite.mutateAsync({ tenantSlug, locale, path: currentPath });
            toast.success("Page published successfully");
        } catch {
            toast.error("Failed to publish page");
        }
    };

    const handlePageSwitch = (path: string) => {
        const pathSegments = path === "/" ? [] : path.slice(1).split("/");
        const newUrl = `/${locale}/${tenantSlug}/edit${path === "/" ? "" : `/${pathSegments.join("/")}`}`;
        router.push(newUrl);
    };

    return (
        <div className="puck-custom-theme flex h-screen w-full bg-slate-950 text-slate-100">
            {/* Page Navigation Sidebar */}
            <div className="w-64 border-r border-slate-800 bg-slate-900 p-4 overflow-y-auto">
                <div className="mb-4">
                    <h2 className="text-lg font-semibold text-slate-100 mb-2">Pages</h2>
                    <p className="text-xs text-slate-400 mb-3">
                        Switch between pages to edit their content
                    </p>
                </div>

                {bundleLoadFailed && (
                    <div className="mb-4 rounded border border-amber-700/60 bg-amber-950/40 p-3 text-xs text-amber-200">
                        The system editor bundle could not be loaded. Using the manifest editor instead.
                    </div>
                )}

                <div className="space-y-1">
                    {pages.length === 0 && (
                        <div className="text-sm text-slate-400 p-3 bg-slate-800 rounded">
                            No pages available. Pages are synced from the system.
                        </div>
                    )}
                    {pages.map((page) => (
                        <button
                            key={page.path}
                            onClick={() => handlePageSwitch(page.path)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded text-left text-sm transition-colors ${page.path === currentPath
                                ? "bg-blue-600 text-white"
                                : "hover:bg-slate-800 text-slate-300"
                                }`}
                        >
                            <span className="flex-1 truncate">{page.path}</span>
                            {page.published_at && (
                                <span className="ml-2 text-xs opacity-60" title="Published">
                                    ✓
                                </span>
                            )}
                        </button>
                    ))}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800">
                    <p className="text-xs text-slate-500">
                        💡 Page structure is managed by the system developer. You can only edit content.
                    </p>
                </div>
            </div>

            {/* Puck Editor */}
            <div className="flex-1">
                <Puck
                    plugins={plugins}
                    data={initialData}
                    config={configWithDesignedComponents}
                    headerPath={currentPath}
                    onChange={sendPreviewUpdate}
                    onPublish={handlePublish}
                />
            </div>
            {previewUrl ? (
                <aside className="hidden w-[42%] min-w-[360px] border-l border-slate-800 bg-white lg:block">
                    <div className="flex h-10 items-center border-b border-slate-200 px-4 text-sm font-medium text-slate-700">
                        Live preview
                    </div>
                    <iframe
                        ref={previewRef}
                        title="System live preview"
                        src={previewUrl}
                        className="h-[calc(100%-2.5rem)] w-full border-0"
                        onLoad={() => sendPreviewUpdate(initialData)}
                    />
                </aside>
            ) : null}
        </div>
    );
}
