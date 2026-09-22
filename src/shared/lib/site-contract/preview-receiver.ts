import { parsePreviewMessageV1, PREVIEW_PROTOCOL_VERSION, type PreviewMessageV1 } from "./protocol";
import type { SiteDocumentV1 } from "./document";
import { isAllowedMessageOrigin } from "./url-policy";

export type PreviewReceiverOptions = {
  allowedEditorOrigins: readonly string[];
  tenantSlug: string;
  sessionId: string;
  nonce: string;
  currentRevision: number;
  onDocument: (document: SiteDocumentV1, message: Extract<PreviewMessageV1, { type: "PREVIEW_INIT" | "DOCUMENT_UPDATE" }>) => void;
  onRejected?: (reason: "origin" | "source" | "protocol" | "identity" | "stale_revision") => void;
};

export const DEFAULT_EDITOR_ORIGINS = ["https://app.graphood.com", "https://graphood.com", "https://www.graphood.com", "http://localhost:3000", "http://127.0.0.1:3000"] as const;

function postResponse(origin: string, message: PreviewMessageV1) { window.parent.postMessage(message, origin); }

export function receivePreviewMessage(event: MessageEvent<unknown>, options: PreviewReceiverOptions): boolean {
  if (!isAllowedMessageOrigin(event.origin, options.allowedEditorOrigins)) { options.onRejected?.("origin"); return false; }
  if (event.source !== window.parent) { options.onRejected?.("source"); return false; }
  const parsed = parsePreviewMessageV1(event.data);
  if (!parsed.success) { options.onRejected?.("protocol"); return false; }
  const message = parsed.data;
  if (message.type !== "PREVIEW_INIT" && message.type !== "DOCUMENT_UPDATE") { options.onRejected?.("protocol"); return false; }
  const { payload } = message;
  if (payload.tenantSlug !== options.tenantSlug || payload.sessionId !== options.sessionId || payload.nonce !== options.nonce) { options.onRejected?.("identity"); return false; }
  if (payload.revision < options.currentRevision) {
    options.onRejected?.("stale_revision");
    postResponse(event.origin, { version: PREVIEW_PROTOCOL_VERSION, type: "ERROR", payload: { tenantSlug: options.tenantSlug, pagePath: payload.pagePath, sessionId: options.sessionId, nonce: options.nonce, revision: options.currentRevision, code: "STALE_REVISION", message: "Preview update is older than the current state." } });
    return false;
  }
  options.onDocument(payload.document, message);
  postResponse(event.origin, { version: PREVIEW_PROTOCOL_VERSION, type: "ACK", payload: { tenantSlug: options.tenantSlug, pagePath: payload.pagePath, sessionId: options.sessionId, nonce: options.nonce, revision: payload.revision, acknowledgedType: message.type } });
  return true;
}