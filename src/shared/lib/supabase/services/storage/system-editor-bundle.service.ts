import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
    systemEditorBundleRuntimeSchema,
    type SystemEditorBundleRuntime,
} from "@/shared/lib/schemas/system-editor.schema";
import { getSystemEditorConfig, updateSystemEditorConfig } from "../systems/system-editor-config.service";

export const SYSTEM_EDITOR_BUNDLE_BUCKET = "system-bundles";
export const SYSTEM_EDITOR_BUNDLE_MAX_BYTES = 20 * 1024 * 1024;
export const SYSTEM_EDITOR_BUNDLE_MIME_TYPES = [
    "application/javascript",
    "text/javascript",
    "application/x-javascript",
] as const;
export const SYSTEM_EDITOR_STYLESHEET_MAX_BYTES = 5 * 1024 * 1024;

function sha256Integrity(bytes: ArrayBuffer): string {
    return `sha256-${createHash("sha256").update(Buffer.from(bytes)).digest("base64")}`;
}

function assertIntegrity(bytes: ArrayBuffer, integrity?: string): void {
    if (integrity && sha256Integrity(bytes) !== integrity) {
        throw new Error("integrityMismatch");
    }
}

function assertSystemBundlePath(systemId: string, storagePath: string): void {
    const parsed = systemEditorBundleRuntimeSchema.shape.storagePath.safeParse(storagePath);
    if (!parsed.success || !storagePath.startsWith(`${systemId}/`)) {
        throw new Error("invalidBundlePath");
    }
}

function assertStylesheetPaths(systemId: string, paths: string[]): void {
    const cssPathSchema = systemEditorBundleRuntimeSchema.shape.cssPaths.unwrap().element;
    for (const path of paths) {
        const parsed = cssPathSchema.safeParse(path);
        if (!parsed.success || !path.startsWith(`${systemId}/`)) {
            throw new Error("invalidBundlePath");
        }
    }
}

export async function uploadSystemEditorBundle(
    supabase: SupabaseClient,
    systemId: string,
    file: File,
    runtime: Omit<SystemEditorBundleRuntime, "storagePath" | "kind"> & { storagePath?: string },
    stylesheets: Array<{ file: File; storagePath?: string }> = [],
): Promise<SystemEditorBundleRuntime> {
    if (!SYSTEM_EDITOR_BUNDLE_MIME_TYPES.includes(file.type as (typeof SYSTEM_EDITOR_BUNDLE_MIME_TYPES)[number])) {
        throw new Error("invalidType");
    }
    if (file.size <= 0 || file.size > SYSTEM_EDITOR_BUNDLE_MAX_BYTES) {
        throw new Error("tooLarge");
    }

    const fileBytes = await file.arrayBuffer();

    const version = runtime.version;
    const storagePath = runtime.storagePath ?? `${systemId}/${version}/editor.js`;
    assertSystemBundlePath(systemId, storagePath);

    const cssPaths = runtime.cssPaths?.length
        ? runtime.cssPaths
        : stylesheets.map((_, index) => `${systemId}/${version}/editor-${index + 1}.css`);
    assertStylesheetPaths(systemId, cssPaths);

    if (stylesheets.length !== cssPaths.length) {
        throw new Error("invalidBundlePath");
    }

    const bundleRuntime = systemEditorBundleRuntimeSchema.parse({
        ...runtime,
        apiVersion: 1,
        kind: "esm",
        storagePath,
        cssPaths,
        integrity: runtime.integrity ?? sha256Integrity(fileBytes),
    });
    assertIntegrity(fileBytes, bundleRuntime.integrity);

    const { error: uploadError } = await supabase.storage
        .from(SYSTEM_EDITOR_BUNDLE_BUCKET)
        .upload(storagePath, file, {
            cacheControl: "31536000",
            contentType: "application/javascript",
            upsert: false,
        });

    if (uploadError) {
        throw new Error(uploadError.message || "uploadFailed");
    }

    const uploadedStylesheets: string[] = [];
    try {
        for (const [index, stylesheet] of stylesheets.entries()) {
            if (stylesheet.file.type !== "text/css" || stylesheet.file.size <= 0 || stylesheet.file.size > SYSTEM_EDITOR_STYLESHEET_MAX_BYTES) {
                throw new Error("invalidStylesheet");
            }
            const stylesheetPath = stylesheet.storagePath ?? cssPaths[index];
            assertStylesheetPaths(systemId, [stylesheetPath]);
            const { error } = await supabase.storage
                .from(SYSTEM_EDITOR_BUNDLE_BUCKET)
                .upload(stylesheetPath, stylesheet.file, {
                    cacheControl: "31536000",
                    contentType: "text/css",
                    upsert: false,
                });
            if (error) throw new Error(error.message || "uploadFailed");
            uploadedStylesheets.push(stylesheetPath);
        }
    } catch (error) {
        await supabase.storage.from(SYSTEM_EDITOR_BUNDLE_BUCKET).remove([storagePath, ...uploadedStylesheets]);
        throw error;
    }

    try {
        const config = await getSystemEditorConfig(supabase, systemId);
        await updateSystemEditorConfig(supabase, systemId, {
            ...config,
            editorBundle: bundleRuntime,
        });
    } catch (error) {
        // Do not leave a bundle available without a manifest pointer. Best effort
        // cleanup keeps a failed registration from accumulating orphaned files.
        await supabase.storage.from(SYSTEM_EDITOR_BUNDLE_BUCKET).remove([storagePath, ...uploadedStylesheets]);
        throw error;
    }

    return bundleRuntime;
}

export async function registerSystemEditorBundle(
    supabase: SupabaseClient,
    systemId: string,
    runtimeInput: Omit<SystemEditorBundleRuntime, "kind">,
): Promise<SystemEditorBundleRuntime> {
    const runtime = systemEditorBundleRuntimeSchema.parse({
        ...runtimeInput,
        apiVersion: 1,
        kind: "esm",
    });
    if (!runtime.integrity) throw new Error("integrityRequired");
    assertSystemBundlePath(systemId, runtime.storagePath);
    assertStylesheetPaths(systemId, runtime.cssPaths);

    const { data: bundle, error: bundleError } = await supabase.storage
        .from(SYSTEM_EDITOR_BUNDLE_BUCKET)
        .download(runtime.storagePath);
    if (bundleError || !bundle) {
        throw new Error("bundleNotFound");
    }

    if (bundle.size > SYSTEM_EDITOR_BUNDLE_MAX_BYTES) {
        throw new Error("tooLarge");
    }

    assertIntegrity(await bundle.arrayBuffer(), runtime.integrity);

    for (const cssPath of runtime.cssPaths) {
        const { data: stylesheet, error: stylesheetError } = await supabase.storage
            .from(SYSTEM_EDITOR_BUNDLE_BUCKET)
            .download(cssPath);
        if (stylesheetError || !stylesheet) throw new Error("stylesheetNotFound");
        if (stylesheet.size > SYSTEM_EDITOR_STYLESHEET_MAX_BYTES) throw new Error("tooLarge");
    }

    const config = await getSystemEditorConfig(supabase, systemId);
    await updateSystemEditorConfig(supabase, systemId, {
        ...config,
        editorBundle: runtime,
    });
    return runtime;
}

export async function getSystemEditorBundleSignedUrl(
    supabase: SupabaseClient,
    systemId: string,
    expiresInSeconds = 300,
): Promise<{ runtime: SystemEditorBundleRuntime; url: string; cssUrls: string[] }> {
    const config = await getSystemEditorConfig(supabase, systemId);
    if (!config.editorBundle) throw new Error("bundleNotConfigured");
    assertSystemBundlePath(systemId, config.editorBundle.storagePath);
    assertStylesheetPaths(systemId, config.editorBundle.cssPaths);

    const { data, error } = await supabase.storage
        .from(SYSTEM_EDITOR_BUNDLE_BUCKET)
        .createSignedUrl(config.editorBundle.storagePath, expiresInSeconds);
    if (error || !data?.signedUrl) throw new Error("signedUrlFailed");

    const cssUrls: string[] = [];
    for (const cssPath of config.editorBundle.cssPaths) {
        const { data: cssData, error: cssError } = await supabase.storage
            .from(SYSTEM_EDITOR_BUNDLE_BUCKET)
            .createSignedUrl(cssPath, expiresInSeconds);
        if (cssError || !cssData?.signedUrl) throw new Error("signedUrlFailed");
        cssUrls.push(cssData.signedUrl);
    }

    return { runtime: config.editorBundle, url: data.signedUrl, cssUrls };
}

