import type { SiteDocumentV1 } from "./document";
import { z } from "zod";
import { siteDocumentV1Schema } from "./schema";

export const PREVIEW_PROTOCOL_VERSION = 1 as const;

export type PreviewContext = {
  tenantSlug: string;
  pagePath: string;
  sessionId: string;
  nonce: string;
  revision: number;
};

export type PreviewMessageV1 =
  | { version: typeof PREVIEW_PROTOCOL_VERSION; type: "PREVIEW_INIT"; payload: PreviewContext & { document: SiteDocumentV1 } }
  | { version: typeof PREVIEW_PROTOCOL_VERSION; type: "DOCUMENT_UPDATE"; payload: PreviewContext & { document: SiteDocumentV1 } }
  | { version: typeof PREVIEW_PROTOCOL_VERSION; type: "ACK"; payload: PreviewContext & { acknowledgedType: "PREVIEW_INIT" | "DOCUMENT_UPDATE" } }
  | { version: typeof PREVIEW_PROTOCOL_VERSION; type: "ERROR"; payload: PreviewContext & { code: string; message: string } };

const previewContextSchema = z.object({
  tenantSlug: z.string().trim().min(1).max(128),
  pagePath: z.string().startsWith("/").max(2_048),
  sessionId: z.string().trim().min(1).max(256),
  nonce: z.string().trim().min(1).max(256),
  revision: z.number().int().nonnegative(),
}).strict();

export const previewMessageV1Schema = z.discriminatedUnion("type", [
  z.object({ version: z.literal(PREVIEW_PROTOCOL_VERSION), type: z.literal("PREVIEW_INIT"), payload: previewContextSchema.extend({ document: siteDocumentV1Schema }) }).strict(),
  z.object({ version: z.literal(PREVIEW_PROTOCOL_VERSION), type: z.literal("DOCUMENT_UPDATE"), payload: previewContextSchema.extend({ document: siteDocumentV1Schema }) }).strict(),
  z.object({ version: z.literal(PREVIEW_PROTOCOL_VERSION), type: z.literal("ACK"), payload: previewContextSchema.extend({ acknowledgedType: z.enum(["PREVIEW_INIT", "DOCUMENT_UPDATE"]) }) }).strict(),
  z.object({ version: z.literal(PREVIEW_PROTOCOL_VERSION), type: z.literal("ERROR"), payload: previewContextSchema.extend({ code: z.string().trim().min(1).max(128), message: z.string().trim().min(1).max(2_000) }) }).strict(),
]);

export function isPreviewMessageV1(value: unknown): value is PreviewMessageV1 {
  return previewMessageV1Schema.safeParse(value).success;
}

export function parsePreviewMessageV1(value: unknown) {
  return previewMessageV1Schema.safeParse(value);
}
