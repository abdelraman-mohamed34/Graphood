import { z } from "zod";
import { SITE_DOCUMENT_VERSION } from "./document";

const colorSchema = z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i);

const featureGridItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2_000).optional(),
}).strict();

export const componentRegistrySchema = {
  Hero: z.object({
    title: z.string().trim().min(1).max(200),
    subtitle: z.string().max(2_000).optional(),
    backgroundColor: colorSchema.optional(),
  }).strict(),
  TextSection: z.object({
    heading: z.string().max(200).optional(),
    body: z.string().max(20_000),
  }).strict(),
  FeatureGrid: z.object({
    heading: z.string().max(200).optional(),
    items: z.array(featureGridItemSchema).max(100),
  }).strict(),
} as const;

const componentSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("Hero"), id: z.string().min(1).max(128), props: componentRegistrySchema.Hero }).strict(),
  z.object({ type: z.literal("TextSection"), id: z.string().min(1).max(128), props: componentRegistrySchema.TextSection }).strict(),
  z.object({ type: z.literal("FeatureGrid"), id: z.string().min(1).max(128), props: componentRegistrySchema.FeatureGrid }).strict(),
]);

export const siteDocumentV1Schema = z.object({
  version: z.literal(SITE_DOCUMENT_VERSION),
  root: z.object({ props: z.record(z.string(), z.unknown()).optional() }).strict(),
  content: z.array(componentSchema).max(1_000),
  zones: z.record(z.string().min(1).max(128), z.array(componentSchema).max(1_000)),
}).strict();

export type ValidatedSiteDocumentV1 = z.infer<typeof siteDocumentV1Schema>;
export type ValidatedComponent = z.infer<typeof componentSchema>;

export function parseSiteDocumentV1(value: unknown): ValidatedSiteDocumentV1 {
  return siteDocumentV1Schema.parse(value);
}
