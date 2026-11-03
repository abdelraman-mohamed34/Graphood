"use client";

import * as React from "react";
import * as ReactDOM from "react-dom";
import * as ReactDOMClient from "react-dom/client";
import * as JSXRuntime from "react/jsx-runtime";
import * as JSXDevRuntime from "react/jsx-dev-runtime";
import * as Puck from "@puckeditor/core";
import * as PuckRsc from "@puckeditor/core/rsc";
import type { Config } from "@puckeditor/core";

/** The Puck version bundled by Graphood. Remote editor bundles must match it. */
export const GRAPHOOD_EDITOR_API_VERSION = 1 as const;
export const GRAPHOOD_PUCK_VERSION = "0.23.0" as const;

/** Public browser modules shared with trusted system bundles, never tenant data. */
export type EditorRuntime = Readonly<{
    apiVersion: typeof GRAPHOOD_EDITOR_API_VERSION;
    puckVersion: typeof GRAPHOOD_PUCK_VERSION;
    react: typeof React;
    reactDom: typeof ReactDOM;
    reactDomClient: typeof ReactDOMClient;
    jsxRuntime: typeof JSXRuntime;
    jsxDevRuntime: typeof JSXDevRuntime;
    puck: typeof Puck;
    puckRsc: typeof PuckRsc;
}>;

const editorRuntime: EditorRuntime = Object.freeze({
    apiVersion: GRAPHOOD_EDITOR_API_VERSION,
    puckVersion: GRAPHOOD_PUCK_VERSION,
    react: React,
    reactDom: ReactDOM,
    reactDomClient: ReactDOMClient,
    jsxRuntime: JSXRuntime,
    jsxDevRuntime: JSXDevRuntime,
    puck: Puck,
    puckRsc: PuckRsc,
});

function exposeEditorRuntime(): void {
    // Use canonical module identities on every load. Remote hooks and zones
    // must share the host's dispatcher and contexts, even across system changes.
    Object.defineProperty(window, "__graphoodEditorRuntime__", {
        value: editorRuntime,
        writable: false,
        enumerable: false,
        configurable: true, // Allows the canonical runtime to refresh during HMR.
    });
}

export type EditorBundleDescriptor = {
    bundleUrl?: string;
    url?: string;
    storagePath?: string;
    kind?: "classic" | "esm";
    globalName?: string;
    exportName?: string;
    version?: string;
    integrity?: string;
    integrityHash?: string;
    apiVersion?: number;
    editorApiVersion?: number;
    puckVersion?: string;
    systemId?: string;
    cssUrls?: string[];
};

export type EditorRemote = {
    config: Config;
    editorApiVersion?: number;
    puckVersion?: string;
    systemId?: string;
};

type EditorConfigWithRuntime = {
    runtime?: EditorBundleDescriptor;
    editorBundle?: EditorBundleDescriptor;
    bundleUrl?: string;
    storagePath?: string;
    cssUrls?: string[];
};

declare global {
    interface Window {
        __graphoodEditorRemote__?: unknown;
        readonly __graphoodEditorRuntime__?: EditorRuntime;
    }
}

const loadedBundles = new Map<string, Promise<EditorRemote | null>>();
const BUNDLE_LOAD_TIMEOUT_MS = 15_000;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

/**
 * Reads the optional runtime metadata without widening the persisted editor
 * config schema. The server may expose either runtime.bundleUrl/runtime.url or
 * a storagePath resolved to a URL by the action.
 */
export function getEditorBundleDescriptor(config: unknown): EditorBundleDescriptor | null {
    if (!isRecord(config)) return null;

    const configWithRuntime = config as EditorConfigWithRuntime;
    const candidate = isRecord(configWithRuntime.runtime)
        ? configWithRuntime.runtime
        : isRecord(configWithRuntime.editorBundle)
            ? configWithRuntime.editorBundle
            : config;
    const value = candidate.bundleUrl ?? candidate.url ?? candidate.storagePath;
    if (typeof value !== "string" || value.trim().length === 0) return null;

    return {
        bundleUrl: candidate.bundleUrl as string | undefined,
        url: candidate.url as string | undefined,
        storagePath: candidate.storagePath as string | undefined,
        kind: candidate.kind === "esm" ? "esm" : "classic",
        globalName: typeof candidate.globalName === "string" ? candidate.globalName : undefined,
        exportName: typeof candidate.exportName === "string" ? candidate.exportName : undefined,
        version: typeof candidate.version === "string" ? candidate.version : undefined,
        integrity: typeof candidate.integrity === "string" ? candidate.integrity : undefined,
        integrityHash: typeof candidate.integrityHash === "string" ? candidate.integrityHash : undefined,
        apiVersion: typeof candidate.apiVersion === "number" ? candidate.apiVersion : undefined,
        editorApiVersion: typeof candidate.editorApiVersion === "number"
            ? candidate.editorApiVersion
            : typeof candidate.apiVersion === "number"
                ? candidate.apiVersion
                : undefined,
        puckVersion: typeof candidate.puckVersion === "string" ? candidate.puckVersion : undefined,
        systemId: typeof candidate.systemId === "string" ? candidate.systemId : undefined,
        cssUrls: Array.isArray(candidate.cssUrls)
            ? candidate.cssUrls.filter((value): value is string => typeof value === "string")
            : undefined,
    };
}

function resolveBundleUrl(descriptor: EditorBundleDescriptor): string | null {
    const raw = descriptor.bundleUrl ?? descriptor.url ?? descriptor.storagePath;
    if (!raw) return null;

    try {
        const url = new URL(raw, window.location.origin);
        const localDevelopment = url.hostname === "localhost" || url.hostname === "127.0.0.1";
        if (url.protocol !== "https:" && !(url.protocol === "http:" && localDevelopment)) return null;
        return url.toString();
    } catch {
        return null;
    }
}

function isPuckConfig(value: unknown): value is Config {
    if (!isRecord(value) || !isRecord(value.components)) return false;
    return Object.values(value.components).every((component) => {
        return isRecord(component) && typeof component.render === "function";
    });
}

function isCompatibleRemote(value: unknown, descriptor: EditorBundleDescriptor): value is EditorRemote {
    if (!isRecord(value) || !isPuckConfig(value.config)) return false;

    const editorApiVersion = value.editorApiVersion ?? descriptor.editorApiVersion;
    const puckVersion = value.puckVersion ?? descriptor.puckVersion;
    return editorApiVersion === GRAPHOOD_EDITOR_API_VERSION && puckVersion === GRAPHOOD_PUCK_VERSION;
}

function loadScript(
    url: string,
    kind: EditorBundleDescriptor["kind"],
    integrity?: string,
): Promise<void> {
    return new Promise((resolve, reject) => {
        const existing = Array.from(document.scripts).find(
            (script) => script.dataset.graphoodEditorBundle === url,
        );
        if (existing) {
            if (existing.dataset.loaded === "true") {
                resolve();
                return;
            }
            existing.addEventListener("load", () => resolve(), { once: true });
            existing.addEventListener("error", () => reject(new Error("Editor bundle failed to load.")), { once: true });
            return;
        }

        const script = document.createElement("script");
        script.src = url;
        script.async = true;
        if (kind === "esm") script.type = "module";
        if (integrity) {
            script.integrity = integrity;
            script.crossOrigin = "anonymous";
        }
        script.dataset.graphoodEditorBundle = url;

        const timeout = window.setTimeout(() => {
            script.remove();
            reject(new Error("Editor bundle load timed out."));
        }, BUNDLE_LOAD_TIMEOUT_MS);

        script.addEventListener("load", () => {
            window.clearTimeout(timeout);
            script.dataset.loaded = "true";
            resolve();
        }, { once: true });
        script.addEventListener("error", () => {
            window.clearTimeout(timeout);
            script.remove();
            reject(new Error("Editor bundle failed to load."));
        }, { once: true });
        document.head.appendChild(script);
    });
}

function loadStylesheets(urls: string[] | undefined): void {
    for (const rawUrl of urls ?? []) {
        try {
            const url = new URL(rawUrl, window.location.origin);
            const localDevelopment = url.hostname === "localhost" || url.hostname === "127.0.0.1";
            if (url.protocol !== "https:" && !(url.protocol === "http:" && localDevelopment)) continue;
            if (Array.from(document.querySelectorAll<HTMLLinkElement>("link[data-graphood-editor-css]"))
                .some((link) => link.href === url.toString())) continue;
            const link = document.createElement("link");
            link.rel = "stylesheet";
            link.href = url.toString();
            link.dataset.graphoodEditorCss = "true";
            document.head.appendChild(link);
        } catch {
            // A stylesheet is an enhancement; the JS contract remains usable.
        }
    }
}

/**
 * Loads a trusted System editor bundle and returns its Puck config. Any
 * malformed, incompatible, or unreachable bundle returns null so the caller
 * can keep the manifest placeholder editor available.
 */
export function loadEditorBundle(descriptor: EditorBundleDescriptor | null): Promise<EditorRemote | null> {
    if (typeof window === "undefined" || !descriptor) return Promise.resolve(null);

    const url = resolveBundleUrl(descriptor);
    if (!url) return Promise.resolve(null);

    const integrity = descriptor.integrity ?? descriptor.integrityHash;
    if (!integrity || !/^(sha256|sha384|sha512)-[A-Za-z0-9+/=_-]+$/.test(integrity)) {
        return Promise.resolve(null);
    }

    const cached = loadedBundles.get(url);
    if (cached) return cached;

    const request = (async () => {
        try {
            // Avoid accepting a previous system's global when this bundle does
            // not initialize correctly.
            if (descriptor.globalName) {
                const [last, ...rest] = descriptor.globalName.split(".").reverse();
                let scope: Record<string, unknown> = window as unknown as Record<string, unknown>;
                for (const key of rest.reverse()) {
                    const next = scope[key];
                    if (!isRecord(next)) {
                        scope = {};
                        break;
                    }
                    scope = next;
                }
                if (scope && last) delete scope[last];
            } else {
                window.__graphoodEditorRemote__ = undefined;
            }
            exposeEditorRuntime();
            await loadScript(url, descriptor.kind, integrity);
            loadStylesheets(descriptor.cssUrls);
            const remote = descriptor.globalName
                ? descriptor.globalName.split(".").reduce<unknown>(
                    (value, key) => isRecord(value) ? value[key] : undefined,
                    window,
                )
                : window.__graphoodEditorRemote__;
            return isCompatibleRemote(remote, descriptor) ? remote : null;
        } catch {
            return null;
        }
    })();

    loadedBundles.set(url, request);
    return request;
}
