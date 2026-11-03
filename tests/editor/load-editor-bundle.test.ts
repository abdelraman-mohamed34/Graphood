/** @jest-environment jsdom */

jest.mock("@puckeditor/core", () => ({ DropZone: jest.fn(), Render: jest.fn() }));
jest.mock("@puckeditor/core/rsc", () => ({ Render: jest.fn() }));

import * as React from "react";
import * as ReactDOM from "react-dom";
import * as ReactDOMClient from "react-dom/client";
import * as JSXRuntime from "react/jsx-runtime";
import * as JSXDevRuntime from "react/jsx-dev-runtime";
import * as Puck from "@puckeditor/core";
import * as PuckRsc from "@puckeditor/core/rsc";
import {
    loadEditorBundle,
    type EditorBundleDescriptor,
    type EditorRemote,
} from "@/shared/lib/editor/load-editor-bundle";

function descriptor(name: string): EditorBundleDescriptor {
    return {
        bundleUrl: `https://storage.example/${name}.js`,
        kind: "esm",
        apiVersion: 1,
        editorApiVersion: 1,
        puckVersion: "0.23.0",
        integrity: "sha256-test-integrity",
    };
}

function installRemote(remote: EditorRemote): jest.SpyInstance {
    const originalAppend = document.head.appendChild.bind(document.head);
    return jest.spyOn(document.head, "appendChild").mockImplementation((node) => {
        const result = originalAppend(node);
        if (node instanceof HTMLScriptElement) {
            // The browser executes a module only after its script was attached.
            expect(window.__graphoodEditorRuntime__).toBeDefined();
            window.__graphoodEditorRemote__ = remote;
            node.dispatchEvent(new Event("load"));
        }
        return result;
    });
}

afterEach(() => {
    jest.restoreAllMocks();
    document.head.innerHTML = "";
    window.__graphoodEditorRemote__ = undefined;
    Reflect.deleteProperty(window, "__graphoodEditorRuntime__");
});

test("remote renderers receive the exact host module instances before execution", async () => {
    const remote: EditorRemote = {
        config: { components: { Hero: { render: () => React.createElement("div") } } },
    };
    installRemote(remote);

    expect(await loadEditorBundle(descriptor("shared-runtime"))).toBe(remote);
    const runtime = window.__graphoodEditorRuntime__;
    expect(runtime).toMatchObject({ apiVersion: 1, puckVersion: "0.23.0" });
    expect(runtime?.react.useState).toBe(React.useState);
    expect(runtime?.react.createContext).toBe(React.createContext);
    expect(runtime?.reactDom.createPortal).toBe(ReactDOM.createPortal);
    expect(runtime?.reactDomClient.createRoot).toBe(ReactDOMClient.createRoot);
    expect(runtime?.jsxRuntime.jsx).toBe(JSXRuntime.jsx);
    expect(runtime?.jsxDevRuntime.jsxDEV).toBe(JSXDevRuntime.jsxDEV);
    expect(runtime?.puck.DropZone).toBe(Puck.DropZone);
    expect(runtime?.puckRsc.Render).toBe(PuckRsc.Render);
    expect(Object.isFrozen(runtime)).toBe(true);
    expect(Object.getOwnPropertyDescriptor(window, "__graphoodEditorRuntime__")?.writable).toBe(false);
});

test("a later system load restores canonical runtime instead of accepting a stale global", async () => {
    installRemote({ config: { components: {} } });
    await loadEditorBundle(descriptor("first-system"));
    const canonical = window.__graphoodEditorRuntime__;
    Object.defineProperty(window, "__graphoodEditorRuntime__", {
        value: { apiVersion: 1, react: { useState: () => undefined } },
        configurable: true,
    });

    await loadEditorBundle(descriptor("second-system"));
    expect(window.__graphoodEditorRuntime__).toBe(canonical);
});

test("sharing host modules preserves the existing incompatible-bundle fallback", async () => {
    installRemote({ config: { components: {} }, puckVersion: "0.22.0" });
    expect(await loadEditorBundle(descriptor("incompatible"))).toBeNull();
});
