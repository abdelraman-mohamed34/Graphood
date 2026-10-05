/**
 * Versioned document contract shared by the editor and remote storefront.
 *
 * The set of valid component types and their prop shapes is no longer
 * hand-duplicated here — it is derived from `blockRegistry`
 * (`tenant-site/block-registry.ts`), the single source of truth for what a
 * block is. See `site-contract/schema.ts` for the generated Zod schema and
 * `docs/03-site-editor-architecture-audit.md` section 5 for the rationale.
 */
export const SITE_DOCUMENT_VERSION = 1 as const;

/** A block instance as it appears in `content`/`zones`. Props are validated against the registered block's schema at the boundary (save/publish actions), not by this structural type. */
export type SiteComponent = {
  type: string;
  id: string;
  props: Record<string, unknown>;
};

export type SiteRoot = {
  props?: Record<string, unknown>;
};

export type SiteZone = SiteComponent[];

export interface SiteDocumentV1 {
  version: typeof SITE_DOCUMENT_VERSION;
  root: SiteRoot;
  content: SiteComponent[];
  zones: Record<string, SiteZone>;
}
