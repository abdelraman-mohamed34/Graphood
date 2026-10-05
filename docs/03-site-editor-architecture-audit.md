# Graphood Site Editor — Architectural Audit & Redesign Strategy

> **Status tracking (updated 2025-01-09)**
>
> | Phase | Description | Status |
> | ----- | ----------- | ------ |
> | 1 | Land the registry (`block-registry.ts`, one file per block, generated validator) | ✅ Done |
> | 2 | Swap `buildPuckConfigFromSchema` for `buildPuckConfig(enabledTypes)` in `site-editor.tsx` | ✅ Done |
> | 3 | Point the published-site renderer at the same `blockRegistry` lookup | ✅ Done |
> | 4 | Land the editor bug fixes in §5.4 | ✅ Done |
> | 5 | Revisit tenant-defined block *shapes* (product decision, not a code task) | ✅ Decision: Not applicable (see Phase 6) |
>
> Details of what each phase delivered and what remains live in §5.5.1 below.

## 1. What's actually wired up today

The pipeline has five independent representations of "what a block is," and they
are not kept in sync:

1. **`GraphoodSiteSchema`** (`tenant-site/schema-types.ts`) — a tenant-specific,
   DB/action-driven block schema (`getTenantBlockSchemaAction`), loose types:
   `type: "text" | "textarea" | "number" | "color" | "select" | "array"`, free-form
   `field.type` strings, no `id` field for arrayFields validation.
2. **Puck `Config`**, built at runtime by `buildPuckConfigFromSchema()` in
   `schema-translator.ts` — converts (1) into a Puck component config with a
   **generic `renderBlock()`** that only renders a debug `<dl>` list of raw
   prop values (see lines 84-110 of `schema-translator.ts`). This is **not**
   the tenant site's actual visual components — it's a placeholder/inspector view.
3. **`TenantSiteDocument`** (`tenant-site/types.ts`) — the loose, permissive shape
   Puck's `onChange` actually produces client-side: `props: Record<string, Json>`,
   no discriminated union, no per-block-type shape enforcement.
4. **`SiteDocumentV1` + `siteDocumentV1Schema`** (`site-contract/document.ts` +
   `site-contract/schema.ts`) — a **hardcoded, strict, closed** Zod schema with
   exactly three allowed component types: `Hero`, `TextSection`, `FeatureGrid`,
   each with `.strict()` object validation (extra keys rejected outright).
5. **`tenantSiteConfig`** (`tenant-site/config.tsx`) — yet another, separate,
   hand-written Puck config with real render functions (`Hero`, `CallToAction`,
   etc.) that looks like it's meant for the actual published site renderer, with
   its own field definitions that don't match (3) or (4) either (e.g. `eyebrow`,
   `buttonLabel` fields that don't exist in `HeroProps`/`ComponentPropsMap`).

None of these five share a source of truth. That is the root defect, and every
symptom you're seeing (edits not applying, saves failing, preview breaking)
traces back to this fan-out.

## 2. Concrete failure paths I traced

### 2a. Editor renders the wrong components (visible immediately)

`site-editor.tsx` builds its Puck config from `buildPuckConfigFromSchema(schema)`,
whose `render` function is:

```ts
render: (props: DynamicProps) => renderBlock(block.label, props),
```

`renderBlock` just dumps a `<dl>` of raw key/value pairs styled as a debug card
(`schema-translator.ts:84-110`). This means **the editor canvas never shows
tenants their actual Hero/TextSection/FeatureGrid components** — it shows a
generic property inspector card for every block type. Any visual fidelity
between what a tenant designs and what ends up live is accidental. This alone
explains "design changes are either not applying cleanly" — visually, nothing
tenant-recognizable is being rendered in the first place.

### 2b. Save silently rejects most edits tenants make

`saveSiteDraftAction` runs the freeform `TenantSiteDocument` the editor
produced through `parseSiteDocumentV1()`, which is `siteDocumentV1Schema.parse()`
— a **strict, closed Zod schema allowing only `Hero | TextSection | FeatureGrid`**
with `.strict()` object shapes (`schema.ts:27-38`). But:

- `GraphoodSiteSchema` is tenant-scoped and loaded dynamically
  (`getTenantBlockSchemaAction(tenant_slug)`), implying tenants can have
  **custom block types** beyond Hero/TextSection/FeatureGrid, and custom field
  sets per block (e.g. a `select` or `array` field with nested `arrayFields`).
- The moment a tenant's schema defines any block type not in the hardcoded
  three, or any field not in the corresponding `.strict()` Zod object,
  `parseSiteDocumentV1` throws, `saveSiteDraftAction` catches it and returns
  `"The site draft is invalid or too large."` — a generic, unhelpful error,
  and **the draft never saves**. The 1-second-debounced autosave
  (`queueDraftSave`) will keep firing and keep failing silently in the console
  (`console.error` only, no toast) for every field on every custom block.
- Even `CallToAction`, which is a real, hand-authored component in
  `tenant-site/config.tsx`, isn't in the Zod discriminated union at all — so
  any tenant site that uses a `CallToAction` block can **never save a draft**,
  full stop.

This is the "failing to persist" symptom, and it's not a wiring bug — it's a
structural mismatch: the validation layer was written against a fixed 3-block
demo schema, while the rest of the system (dynamic schema, dynamic Puck config,
a 4th hand-coded component) was built for an open, tenant-extensible block
registry. Two different products living in one codebase.

### 2b-cont. Publish inherits the same failure

`publish()` in `site-editor.tsx` calls `saveDraft()` first and bails with a
toast if that fails — so publish failures are just downstream of the same
validation mismatch. `publishSiteAction` re-runs `parseSiteDocumentV1` on the
persisted `draft_data` (line 53 of `publish-site.action.ts`), meaning even a
draft that *did* save (because it only used the three whitelisted types) is
re-validated at publish time — reasonable defense in depth, but it means there
are three separate points (client Puck render, save action, publish action)
where three different schemas can each reject the same document differently.

### 2c. Preview sync: mechanically sound, but starved upstream

The postMessage protocol itself (`protocol.ts`, `preview-receiver.ts`,
`site-editor.tsx` lines 119-223) is actually well-built: origin allowlisting,
`event.source` check, session/nonce identity binding, revision-based staleness
rejection, ACK/ERROR round-trip. This is **not** where the bug is. But it inherits
two problems from upstream:

- It ships the *editor's* freeform `TenantSiteDocument` as `SiteDocumentV1`
  (`sendPreviewUpdate` casts `document as SiteDocumentV1` — `buildPreviewContext`,
  line 132) without ever validating it client-side against
  `siteDocumentV1Schema`. If the receiving tenant site's renderer expects the
  strict `SiteDocumentV1` shape (discriminated union, three known types) and
  the tenant has custom blocks, the preview will either silently drop unknown
  blocks or throw inside the iframe, which is exactly the "real-time preview
  updating issues" being reported.
- `revision` staleness comparison (`if (message.payload.revision < revisionRef.current) return;`
  in the message handler, and the mirrored check in `preview-receiver.ts`)
  assumes revision is a save-derived monotonic counter. But `sendPreviewUpdate`
  fires on **every keystroke/onChange**, before any save has happened, always
  using `revisionRef.current` (the *last saved* revision, not a per-edit
  counter). Multiple rapid edits between saves all carry the *same* revision
  number. That's not wrong per se (no ordering violation), but it means the
  preview has no way to distinguish or coalesce rapid edits, and if a save
  completes and bumps `revisionRef.current` in the middle of a burst of
  keystrokes, an in-flight older `DOCUMENT_UPDATE` message with the old
  revision number sent moments earlier gets accepted as stale-but-not-rejected
  or rejected outright depending on timing — a real race between
  `saveDraft()`'s revision bump and `queueDraftSave`'s debounced timer, both of
  which mutate/read `revisionRef.current` independently without coordination.

### 2d. `key={tenantSlug}` on `<Puck>` plus external `data` prop

Puck (per its own docs/architecture) treats `data` as **uncontrolled after
mount** — it's initial state, not a controlled prop that re-syncs on every
parent re-render. `site-editor.tsx` passes `data={data as Data}` every render
and relies on Puck to reflect `setData` calls, but Puck's internal store won't
necessarily re-hydrate from a changed `data` prop post-mount (this is a known
Puck footgun). Combined with `key={tenantSlug}` (which forces remount only when
switching tenants, not on data changes), any *external* mutation to `data`
(e.g. a stale-draft-conflict resolution, or a real-time collaboration update
from another editor session) will not visibly update the canvas. Today
nothing does that, but it's a latent trap for the very features ("undo,"
"revert to published," "conflict resolution on stale revision") the
`StaleTenantSiteDraftError` code path implies are expected to exist.

### 2e. No handling for `StaleTenantSiteDraftError` in the editor

`saveSiteDraftAction` returns `{ success: false, code, currentRevision, message }`
when `StaleTenantSiteDraftError` is thrown (concurrent edit from another
session/tab), but `saveDraft()` in `site-editor.tsx` only logs
`result.message` to console — it never surfaces `currentRevision` to the UI,
never offers a reload/merge, and **never stops the autosave loop**, so the next
debounced save will fail identically forever with the same stale revision.
This is a dead-end state for the tenant: the editor looks like it's saving
(no error toast, since only `publish()` calls `toast.error` on failure — the
autosave path never toasts) while it silently never saves again until the page
is reloaded.

### 2f. Puck version / SSR concerns

`iframe: { enabled: false }` means Puck renders the canvas inline in the host
document rather than in Puck's own sandboxed iframe. That's a deliberate
choice here because Graphood already has its *own* separate preview iframe
pane — reasonable — but it means **the editor canvas and the live preview pane
are rendering with two entirely different component implementations**
(`renderBlock` debug view vs. whatever the tenant site's real renderer does),
compounding 2a: tenants are now looking at three different visual
representations of the same document (canvas debug view, live preview iframe,
eventual published site) that can each look different from each other even
when everything is wired correctly.

## 3. Root cause, stated plainly

The system was designed around a **closed, 3-component demo schema**
(`Hero | TextSection | FeatureGrid`, hardcoded in Zod, hardcoded in
`document.ts`'s `SiteComponentType`), but the product requirement — visible in
`GraphoodSiteSchema` being tenant-scoped and dynamically fetched via
`getTenantBlockSchemaAction` — is an **open, tenant/developer-extensible block
registry**. Every bug you're hitting is a seam between those two designs:
validation rejects what the dynamic schema allows, the canvas renders a debug
stand-in instead of real components because there's no mechanism to register a
real React renderer per dynamic-schema block type, and the preview pipeline
ships data whose shape the strict schema on the other end was never built to
accept.

Patching any one seam (e.g. loosening the Zod schema, or improving
`renderBlock`) will just move the mismatch somewhere else. The fix has to
unify the schema, the Puck config, the validator, and the actual renderer
around **one single registry**.

## 4. Architectural options

### Option A — Single JSON-Schema-driven registry (recommended)

One canonical registry, defined by developers, that is simultaneously:
- the Puck component config (fields + defaultProps + `render`)
- the Zod validation schema (derived, not hand-duplicated)
- the actual React component used by both the editor canvas and the published
  site

Concretely: define blocks once as
`{ type, label, fields: ZodRawShape-ish descriptor, Component: React.FC }`,
then generate both the Puck `Field` config and the Zod object schema from the
same field descriptors, and reuse `Component` as Puck's `render` **and** as
the tenant site's actual renderer for that block type. Store the registry
per-tenant (which blocks a tenant has enabled) but keep the underlying
component implementations in a fixed, developer-maintained package —
tenants choose *which* registered blocks to use and configure their fields;
they don't invent new block shapes at runtime.

- Client ease-of-use: excellent — canvas shows real components, WYSIWYG, no
  debug rendering.
- Developer extensibility: excellent — a new block is one file: field
  descriptors + component. No manual Zod duplication, no manual Puck field
  wiring, no separate "translator."
- Performance/security: strong — validation is generated from the same field
  descriptors so it can never drift from what the UI actually allows; no
  eval/dynamic-schema-from-DB security surface.

This is "your own schema-translator, done right" rather than adopting a new
library — Puck is fine as the drag-and-drop shell; the actual fix is
collapsing five representations into one.

### Option B — Puck with per-tenant dynamic config, keep strict Zod as-is

Keep dynamic per-tenant schemas (`GraphoodSiteSchema` from the DB) fully
open-ended, and make the Zod validator generic (build a Zod schema
dynamically from `GraphoodFieldSchema`, `.passthrough()` instead of
`.strict()` where appropriate, discriminated union built from
`schema.map(b => b.type)` at request time instead of hardcoded literals).

- Client ease-of-use: good, if `renderBlock` is also upgraded to real
  per-field visual rendering (still generic, not tenant-branded).
- Developer extensibility: highest — tenants (not just developers) could
  define new block types purely through data, no deploy needed.
- Performance/security: weakest of the three — fully dynamic, DB-driven
  component schemas mean you're validating and rendering arbitrary
  tenant-authored structure at runtime, which is a bigger attack surface
  (XSS via unescaped rendered fields, no compile-time guarantee that
  `defaultProps` matches `fields`) and harder to reason about for support.
  Only worth it if tenant-defined custom blocks (not just tenant-configured
  instances of developer-defined blocks) is a real product requirement.

### Option C — Adopt a heavier visual-builder framework (Craft.js / GrapesJS)

Rip out Puck; use Craft.js for full node-tree control or GrapesJS for a
more traditional page-builder UX (blocks + style manager + code export).

- Client ease-of-use: GrapesJS is arguably friendlier for non-technical
  tenants (style panel, more page-builder-like); Craft.js requires more
  bespoke UI work to reach that bar.
- Developer extensibility: comparable to Puck for Craft.js (React-first,
  similar "user component" registration model); GrapesJS's plugin API is
  less TypeScript/React-idiomatic and would be more friction for a Next.js
  team.
- Performance/security: no material advantage over fixing Puck's usage —
  the actual bug here isn't "Puck is the wrong tool," it's "the schema
  layers around Puck disagree with each other." Migrating frameworks
  without fixing that would reproduce the same bug in a new library.

**Recommendation: Option A.** The problem is not the drag-and-drop library,
it's the absence of a single source of truth for "what is a block." Puck is a
perfectly capable shell for this. Rebuilding on Craft.js or GrapesJS would
cost weeks and not address the actual defect. If real product requirements
later demand tenant-authored (not just tenant-configured) block types, revisit
toward Option B for just that subset, keeping Option A's registry as the
foundation.

## 5. Concrete refactoring plan

### 5.1 Define the registry once

```ts
// shared/lib/tenant-site/blocks/hero.block.tsx
import { z } from "zod";
import { defineBlock } from "../block-registry";

export const heroBlock = defineBlock({
  type: "Hero",
  label: "Hero",
  fields: {
    title: { kind: "text", label: "Title", zod: z.string().trim().min(1).max(200) },
    subtitle: { kind: "textarea", label: "Subtitle", zod: z.string().max(2000).optional() },
    backgroundColor: { kind: "color", label: "Background", zod: z.string().regex(/^#[\da-f]{3,6}$/i).optional() },
  },
  defaultProps: { title: "Welcome", subtitle: "", backgroundColor: "#ffffff" },
  Component: ({ title, subtitle, backgroundColor }) => (
    <section style={{ background: backgroundColor }}>
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </section>
  ),
});
```

`defineBlock` (one small helper, `block-registry.ts`) derives three things from
this single definition:
- a Puck `ComponentConfig` (fields translated from `kind`, `defaultProps`,
  `render: Component`)
- a Zod object schema (`.strict()`) built from each field's `zod`
- the `Component` itself, exported for reuse by the published-site renderer

```ts
// shared/lib/tenant-site/block-registry.ts
export function defineBlock<P extends Record<string, unknown>>(def: BlockDef<P>): RegisteredBlock<P> { ... }

export const blockRegistry = [heroBlock, textSectionBlock, featureGridBlock, callToActionBlock] as const;

export function buildPuckConfig(enabledTypes: string[]): Config { /* filter + map registry -> Puck Config */ }
export function buildDocumentSchema(enabledTypes: string[]) { /* filter + discriminatedUnion from registry zod */ }
export function renderBlockServerSide(component: SiteComponent) { /* look up Component by type, render with props */ }
```

Per-tenant "schema" now means **which block types are enabled**, not a
free-form field description — `GraphoodSiteSchema` collapses to
`string[]` (enabled type names) plus optional per-tenant field overrides
(e.g. hide a field, change a label) rather than reinventing field shapes.
This keeps tenant customization (Option A) without opening arbitrary runtime
schema definition (Option B's risk).

### 5.2 One validator, generated, used everywhere

```ts
// site-contract/schema.ts
export function buildSiteDocumentSchema(enabledTypes: readonly string[]) {
  const components = blockRegistry
    .filter((b) => enabledTypes.includes(b.type))
    .map((b) => z.object({ type: z.literal(b.type), id: z.string().min(1).max(128), props: b.zodSchema }).strict());
  return z.object({
    version: z.literal(SITE_DOCUMENT_VERSION),
    root: z.object({ props: z.record(z.string(), z.unknown()).optional() }).strict(),
    content: z.array(z.discriminatedUnion("type", components)).max(1000),
    zones: z.record(z.string().min(1).max(128), z.array(z.discriminatedUnion("type", components)).max(1000)),
  }).strict();
}
```

`saveSiteDraftAction` and `publishSiteAction` both call
`buildSiteDocumentSchema(tenantEnabledTypes).parse(data)` — same schema,
same source, can't drift. `tenantEnabledTypes` comes from the tenant's site
settings row, not from a hand-authored `GraphoodSiteSchema` object.

### 5.3 Editor and published site share `Component`

`site-editor.tsx` calls `buildPuckConfig(tenantEnabledTypes)` — this now
renders **real** `Hero`/`TextSection`/`FeatureGrid`/`CallToAction`
components in the canvas, not a debug `<dl>`. The published tenant site's
renderer (wherever `content.map(...)` currently happens for a live site)
calls the same `blockRegistry` lookup to render the same `Component` for each
`content[i].type`. Canvas, preview iframe, and published site now render
**the same code path** — eliminating the three-different-visual-representations
problem in 2f.

### 5.4 Fix the editor's own bugs independently of the registry work

These are small, mechanical, and can land immediately without waiting on 5.1–5.3:

- Surface autosave failures: if `saveDraft` returns `success: false`, show a
  toast (not just `console.error`) and **stop the debounce loop** until the
  user acknowledges (especially for `StaleTenantSiteDraftError` — offer a
  "Reload latest" action that re-fetches `initialData`/`initialRevision` and
  calls `setData`/`setRevision`).
- Don't cast the editor's document straight into `SiteDocumentV1` for preview
  messages — validate with `buildSiteDocumentSchema(enabledTypes).safeParse()`
  client-side before `sendPreviewUpdate`; on failure, show a validation error
  in the editor instead of shipping bad data into the iframe.
- Give the debounced autosave its own monotonically increasing local edit
  counter distinct from `revisionRef` (server-confirmed) — use it for
  preview-message ordering so bursts of edits during an in-flight save can't
  race against the revision bump.
- Confirm Puck's `data` prop behavior with the installed `@puckeditor/core`
  version (check `package.json`); if it's uncontrolled post-mount, either
  drive remounts intentionally (`key` on a value that changes when external
  data changes, e.g. `key={`${tenantSlug}-${revision}`}` but only bump
  `revision` in state on server-confirmed external changes, not on every
  local edit) or use Puck's documented imperative API for programmatic
  updates instead of relying on the `data` prop to re-sync.

### 5.5 Migration path

#### 5.5.1 Execution status (updated 2026-09-30)

**Phase 1 — ✅ Done (registry + generated validator)**

- `src/shared/lib/tenant-site/block-registry.ts` landed: `defineBlock`
  (generic for author-side inference, returns type-erased `RegisteredBlock`),
  `buildPropsSchema` (derives the per-block `.strict()` Zod object from the
  field descriptors, with a reserved optional `id` key — see gotcha below),
  `buildPuckConfig(enabledTypes?)`, and the registry itself
  (`Hero`, `TextSection`, `FeatureGrid`, `CallToAction`).
- One file per block in `src/shared/lib/tenant-site/blocks/*.block.tsx`,
  each carrying the real React component from the old `config.tsx`.
- `src/shared/lib/site-contract/schema.ts` now builds the Zod
  `discriminatedUnion` **from the registry** instead of the hand-duplicated
  hardcoded three-type schema. `buildComponentSchema(enabledTypes?)` /
  `buildSiteDocumentSchema(enabledTypes?)` accept an optional block-type
  filter; `parseSiteDocumentV1` uses the full registry.
- Gotchas discovered and fixed during landing:
  - zod v4's `discriminatedUnion` requires a tuple of `$ZodTypeDiscriminable`;
    the type-erased registry array needs
    `as unknown as [z.ZodObject<never>, ...z.ZodObject<never>[]]`.
  - `ValidatedSiteDocumentV1` is the structural `SiteDocumentV1` type (not
    `z.infer`) because the schema is runtime-generated from the type-erased
    registry.
  - **Puck mirrors the component id into `props.id`**, and
    `normalizeTenantSiteDocument` also writes it there — so every block's
    propsSchema carries an optional `id: z.string()` reserved key. Without
    it, save/publish rejects every document ("Unrecognized key: id").
- `npx tsc --noEmit`: zero errors.

**Phase 2 — ✅ Done (editor canvas renders real components)**

- `site-editor.tsx` now builds its Puck config with `buildPuckConfig`
  instead of `buildPuckConfigFromSchema` (the debug `<dl>` translator). The
  canvas renders the real `Hero`/`TextSection`/`FeatureGrid`/`CallToAction`
  components.
- `enabledTypes` comes from the tenant schema intersected with the registry;
  when the intersection is empty (e.g. the legacy default schema's
  "HeroSection"/"FixedBanner" match nothing registered) it falls back to the
  full registry so the palette is never empty.
- Save path verified end-to-end for all four blocks (including the
  `props.id` fix above); `renderToStaticMarkup` simulation confirmed real
  component HTML on the canvas render path. `npx tsc --noEmit`: zero errors.
- `schema-translator.ts` is now unused by the editor and can be deleted in a
  cleanup pass once nothing else imports it.

**Phase 3 — ✅ Done (published site renders the same blocks)**

- New `src/shared/lib/tenant-site/site-renderer.tsx`: `renderSiteComponent`,
  `renderSiteDocument`, and `TenantSitePage` map `content[i].type` to the
  registered `Component` — the same one the editor canvas and the
  save/publish validators use.
- New `src/app/tenants/[tenant]/page.tsx`: first-party published storefront
  for tenant hosts. `src/proxy.ts` rewrites `slug.graphood.com/*` to
  `/tenants/{slug}/*`; the sibling `[[...path]]/route.ts` proxies to the
  system's approved `base_launch_url` when one is configured, and this page
  now serves the root path otherwise, rendering `published_data` through the
  registry (with `revalidate = 60`, matching the public API's cache window).
- Degradation rules: unknown/unregistered block types (e.g. a legacy
  "LegacyBanner" in an old published doc) render `null` for that item with a
  server-side warning instead of crashing the storefront; empty or malformed
  documents fall back to `defaultTenantSiteDocument`; `root.props` only
  interprets a validated hex `backgroundColor`.
- Verified via `renderToStaticMarkup` simulations (all four blocks render,
  unknown types skipped, `props.id`-mirrored documents render, null/empty
  fallbacks, invalid color ignored) plus a round-trip through
  `parseSiteDocumentV1`. `npx tsc --noEmit`: zero errors.

**Phase 4 — ✅ Done (editor bug fixes, §5.4)** — completed 2025-01-09:

1. **Autosave failure surfacing**: Added toast notifications for all save failures.
   - Generic failures show a dismissable error toast with 5s duration
   - Stale draft errors (`STALE_REVISION`) show a persistent toast with a "Reload 
     latest version" action button
   - Autosave loop stops immediately on any failure (via `autosaveEnabled` state)
   - User must acknowledge the error before autosave resumes
   
2. **Client-side validation before preview updates**: 
   - `buildSiteDocumentSchema(enabledTypes)` generates the document schema based on
     enabled block types
   - `sendPreviewUpdate` runs `safeParse` validation before sending postMessage
   - Validation failures are logged and set `hasValidationError` state
   - Invalid documents are not sent to the preview iframe
   - UI shows validation error banner in the preview pane
   
3. **Separate edit counter for preview ordering**:
   - Added `editCounterRef` that increments on every `onChange` (independent of
     server-confirmed `revision`)
   - Preview messages now include `editCounter` in payload
   - Preview receiver checks `editCounter` for ordering (with revision fallback for
     backward compatibility)
   - Eliminates race conditions between rapid edits and in-flight save operations
   
4. **Puck data prop behavior for external updates**:
   - Changed Puck `key` from `{tenantSlug}` to `{tenantSlug}-{revision}`
   - Forces remount when `revision` changes (e.g., after reload from stale draft)
   - Ensures external data changes (conflict resolution, reload) properly reset
     the editor canvas
   
5. **i18n additions**:
   - Added translations for all new error messages in both English and Arabic
   - Keys: `draftSaveError`, `draftSaveStale`, `reloadLatest`, `validationError`,
     `previewUpdateError`

**Phase 5 — ✅ Decision: Not pursuing (2026-10-02)**

After clarifying the product model, Phase 5 (tenant-defined block shapes) is
**not applicable** to Graphood's marketplace architecture. Graphood acts as
infrastructure where **external creators register blocks via API**, not where
tenants define arbitrary block schemas themselves.

**What actually exists:**
- `tenant_block_schemas` table stores per-tenant block configurations (JSONB array)
- Blocks are dynamically fetched from the database, not hardcoded
- Default schema includes `HeroSection` and `FixedBanner`

**Phase 6 — ✅ Foundation Complete (2026-10-04)**

See [docs/04-block-system-architecture.md](04-block-system-architecture.md) for complete documentation.

**Phase 6a Complete:**
1. ✅ Created `blocks` table (global registry for creator-published blocks)
2. ✅ Created `tenant_enabled_blocks` table (tenant installation tracking)
3. ✅ Built Creator API (`POST /api/developer/blocks` + CRUD endpoints)
4. ✅ Built Marketplace API (`GET /api/marketplace/blocks` + search)
5. ✅ Implemented services layer (blocks.service.ts, tenant-enabled-blocks.service.ts)
6. ✅ Implemented actions layer (create, enable, disable, get)
7. ✅ Added validation schemas (blocks.schema.ts)
8. ✅ Added i18n support (en.json, ar.json)
9. ✅ Updated database types (blocks, tenant_enabled_blocks, enums)

**Phase 6-A — 🔴 Critical Next (Site Editor Integration):**
This phase connects the global registry to the existing site editor:
1. 🔴 Update `getTenantBlockSchemaAction` to read from `tenant_enabled_blocks`
2. 🔴 Modify site editor to use global registry blocks
3. 🔴 Update site renderer to lookup enabled blocks
4. 🔴 Create migration to seed default blocks and migrate existing data

**Phase 6-B — 🔴 Critical (React Query Hooks):**
Required for all UI components to interact with the block system.

**Phase 6-C — 🔴 Critical (Default Blocks Seeding):**
New tenants need starter blocks (Hero, TextSection, FeatureGrid, CallToAction).

**Remaining Phases (6b-6I):** See full roadmap in 04-block-system-architecture.md
- 🟡 Marketplace UI, Admin Approval, Versioning, Rate Limiting
- 🟢 Analytics, Dependencies, Preview/Screenshots, Testing Sandbox

The global marketplace registry is now the foundation for all block operations.

#### 5.5.2 Original migration checklist

1. Land the registry (`block-registry.ts`, one file per existing block:
   Hero, TextSection, FeatureGrid, CallToAction) and generated validator —
   ship behind the existing three block types first, so `parseSiteDocumentV1`
   becomes `buildSiteDocumentSchema(["Hero","TextSection","FeatureGrid","CallToAction"]).parse`,
   a strict behavioral superset of today (adds `CallToAction` support, fixes
   the save-breaking gap in 2b).
2. Swap `buildPuckConfigFromSchema` for `buildPuckConfig(enabledTypes)` in
   `site-editor.tsx` — canvas now renders real components.
3. Point the published-site renderer at the same `blockRegistry` lookup.
4. Land the editor bug fixes in 5.4.
5. Only after the above is stable, revisit whether tenants need to define
   genuinely new block *shapes* (not just toggle/configure developer-defined
   blocks) — if yes, that's an Option-B-style extension scoped narrowly to
   that feature, not a reversal of the registry work.
