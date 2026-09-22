import { parseSiteDocumentV1 } from "@/shared/lib/site-contract/schema";
import { receivePreviewMessage } from "@/shared/lib/site-contract/preview-receiver";

const document = { version: 1 as const, root: {}, zones: {}, content: [{ type: "Hero" as const, id: "hero", props: { title: "Hello" } }] };
const context = { tenantSlug: "tenant-a", pagePath: "/", sessionId: "session", nonce: "nonce", revision: 2, document };

describe("visual builder contract", () => {
  it("accepts a valid SiteDocumentV1 and rejects unknown component props", () => {
    expect(parseSiteDocumentV1(document).content[0].type).toBe("Hero");
    expect(() => parseSiteDocumentV1({ ...document, content: [{ ...document.content[0], props: { title: "x", javascript: "bad" } }] })).toThrow();
  });

  it("rejects invalid origins, tampered nonces, and stale revisions", () => {
    const onDocument = jest.fn();
    const rejected: string[] = [];
    const options = { allowedEditorOrigins: ["https://app.graphood.com"], tenantSlug: "tenant-a", sessionId: "session", nonce: "nonce", currentRevision: 2, onDocument, onRejected: (reason: "origin" | "source" | "protocol" | "identity" | "stale_revision") => { rejected.push(reason); } };
    Object.defineProperty(globalThis, "window", { configurable: true, value: { parent: { postMessage: jest.fn() } } });
    expect(receivePreviewMessage({ source: window.parent, origin: "https://evil.example", data: { version: 1, type: "DOCUMENT_UPDATE", payload: context } } as MessageEvent, options)).toBe(false);
    expect(receivePreviewMessage({ source: window.parent, origin: "https://app.graphood.com", data: { version: 1, type: "DOCUMENT_UPDATE", payload: { ...context, nonce: "tampered" } } } as MessageEvent, options)).toBe(false);
    expect(receivePreviewMessage({ source: window.parent, origin: "https://app.graphood.com", data: { version: 1, type: "DOCUMENT_UPDATE", payload: { ...context, revision: 1 } } } as MessageEvent, options)).toBe(false);
    expect(onDocument).not.toHaveBeenCalled();
    expect(rejected).toEqual(["origin", "identity", "stale_revision"]);
  });
});