import { z } from "zod";
import { SITE_DOCUMENT_VERSION, type SiteComponent, type SiteDocumentV1 } from "./document";
import { blockRegistry, getRegisteredBlock } from "@/shared/lib/tenant-site/block-registry";

/**
 * The document validator is generated from `blockRegistry`
 * (`tenant-site/block-registry.ts`) instead of being hand-duplicated here.
 * Each registered block contributes its own `propsSchema`, so the set of
 * valid component types and their prop shapes can never drift from what the
 * editor (Puck config) and the published site (renderer) actually use.
 *
 * `enabledTypes` narrows the schema to a tenant's enabled block set. When
 * omitted, every registered block type is allowed.
 */
export function buildComponentSchema(enabledTypes?: readonly string[]) {
  const blocks = enabledTypes
    ? blockRegistry.filter((block) => enabledTypes.includes(block.type))
    : blockRegistry;

  if (blocks.length === 0) {
    throw new Error("buildComponentSchema requires at least one registered block type.");
  }

  const variants = blocks.map((block) =>
    z
      .object({
        type: z.literal(block.type),
        id: z.string().min(1).max(128),
        props: block.propsSchema,
      })
      .strict(),
  );

  // zod v4's `discriminatedUnion` requires a tuple of "discriminable" schemas.
  // The registry is type-erased (`block.type: string`, `propsSchema: ZodType`),
  // so the mapped array can't be proven discriminable statically. Each variant
  // is a strict `z.object` with a `z.literal` `type` key, which satisfies the
  // runtime contract; we assert that here.
  return z.discriminatedUnion(
    "type",
    variants as unknown as [z.ZodObject<never>, ...z.ZodObject<never>[]],
  );
}

/**
 * Builds the full `SiteDocumentV1` schema, restricted to `enabledTypes` when
 * provided (e.g. a tenant's configured block set). Defaults to every
 * registered block type.
 */
export function buildSiteDocumentSchema(enabledTypes?: readonly string[]) {
  const componentSchema = buildComponentSchema(enabledTypes);

  return z
    .object({
      version: z.literal(SITE_DOCUMENT_VERSION),
      root: z.object({ props: z.record(z.string(), z.unknown()).optional() }).strict(),
      content: z.array(componentSchema).max(1_000),
      zones: z.record(z.string().min(1).max(128), z.array(componentSchema).max(1_000)),
    })
    .strict() as unknown as z.ZodType<SiteDocumentV1>;
}

/** Schema instance covering every currently registered block type. */
export const siteDocumentV1Schema = buildSiteDocumentSchema();

/**
 * The validated output of `siteDocumentV1Schema`. Statically typed as
 * `SiteDocumentV1` (from `./document`): the schema is generated at runtime
 * from `blockRegistry`, so zod's `z.infer` can only see the type-erased
 * `Record<string, unknown>` prop shapes. Runtime validation guarantees each
 * component matches its registered block's `propsSchema`; this type captures
 * that result for consumers.
 */
export type ValidatedSiteDocumentV1 = SiteDocumentV1;
export type ValidatedComponent = SiteComponent;

export function parseSiteDocumentV1(value: unknown): ValidatedSiteDocumentV1 {
  return siteDocumentV1Schema.parse(value) as ValidatedSiteDocumentV1;
}

export { getRegisteredBlock };
