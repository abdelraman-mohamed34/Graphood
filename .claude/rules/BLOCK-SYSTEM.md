# Block System Architecture

## Core Concept

**Graphood is a marketplace platform for dynamic blocks, NOT a pre-built SaaS.**

- External systems/creators register blocks into Graphood's database via API
- Graphood acts as infrastructure + dynamic runtime renderer
- Tenants discover and enable blocks from the registry
- Blocks are fetched from DB and rendered dynamically

**There is NO hardcoded block registry in the codebase.** All blocks come from the database.

---

## Database Schema

### `tenant_block_schemas` Table

Stores the block configuration (enabled block types + field schemas) per tenant.

**Columns:**
- `tenant_id` (UUID, PK) - References `tenants(id)`
- `schema` (JSONB) - Array of `GraphoodBlockSchema` objects
- `updated_by` (UUID) - References `profiles(id)`
- `created_at`, `updated_at` (TIMESTAMPTZ)

**Type Structure:**
```typescript
type GraphoodBlockSchema = {
  type: string;                    // Block type identifier
  label: string;                   // Display name
  permissions?: {
    allowDrag?: boolean;
    allowDelete?: boolean;
  };
  fields: Record<string, GraphoodFieldSchema>;
};

type GraphoodFieldSchema = {
  type: "text" | "textarea" | "number" | "color" | "select" | "array";
  label: string;
  options?: Array<{ label: string; value: string }>;
  arrayFields?: Record<string, GraphoodFieldSchema>;
  defaultValue?: string | number | Array<Record<string, unknown>>;
};
```

### `tenant_site_pages` Table

Stores draft and published site documents for each tenant.

**Columns:**
- `id` (UUID, PK)
- `tenant_id` (UUID, UNIQUE) - References `tenants(id)`
- `draft_data` (JSONB) - Working draft `TenantSiteDocument`
- `published_data` (JSONB) - Live site `TenantSiteDocument`
- `revision` (INTEGER) - Optimistic locking counter
- `published_at`, `published_by`, `updated_by` (tracking fields)
- `created_at`, `updated_at` (TIMESTAMPTZ)

**Type Structure:**
```typescript
type TenantSiteDocument = {
  version: string;
  root: { props?: Record<string, Json> };
  content: SiteComponent[];
  zones: Record<string, SiteComponent[]>;
};

type SiteComponent = {
  type: string;                    // Matches GraphoodBlockSchema.type
  id: string;                      // Unique instance ID
  props: Record<string, Json>;     // Field values
};
```

---

## Application Flow

### Editor Load
```
getTenantBlockSchemaAction(tenantSlug)
  → getTenantBlockSchemaService(supabase, tenantId)
  → SELECT schema FROM tenant_block_schemas WHERE tenant_id = ?
  → Parse with parseGraphoodSiteSchema()
  → buildPuckConfig(schema)
  → Render Puck editor
```

### Save Draft
```
saveSiteDraftAction(data, expectedRevision)
  → saveTenantSiteDraft(supabase, { tenantId, data, expectedRevision })
  → UPDATE tenant_site_pages 
     SET draft_data = ?, revision = revision + 1
     WHERE tenant_id = ? AND revision = expectedRevision
  → Throws StaleTenantSiteDraftError if revision mismatch
```

### Publish
```
publishSiteAction(tenantSlug)
  → Validate draft_data with buildSiteDocumentSchema()
  → publishTenantSiteDraft(supabase, { tenantId, userId })
  → UPDATE tenant_site_pages
     SET published_data = draft_data, published_at = NOW()
  → Invalidate cache
```

### Site Rendering
```
getTenantSitePage(supabase, tenantId)
  → SELECT published_data FROM tenant_site_pages WHERE tenant_id = ?
  → For each component:
     - Lookup block type in tenant_block_schemas
     - Render with GenericBlockRenderer or registered Component
```

---

## Services & Actions

### Core Services

**`tenant-block-registry.service.ts`**
- `getTenantBlockSchemaService(supabase, tenantId)` - Fetch tenant's block schema
- `upsertTenantBlockSchemaService(supabase, { tenantId, schema, updatedBy })` - Save schema

**`tenant-site-page.service.ts`**
- `getTenantSitePage(supabase, tenantId)` - Fetch site page
- `saveTenantSiteDraft(supabase, { tenantId, data, expectedRevision })` - Save with optimistic locking
- `publishTenantSiteDraft(supabase, { tenantId, userId })` - Publish current draft

### Core Actions

- `getTenantBlockSchemaAction(tenantSlug)` - Fetch tenant's block schema
- `saveSiteDraftAction(...)` - Save draft with validation
- `publishSiteAction(tenantSlug)` - Publish validated draft

---

## Schema Validation

All block schemas MUST pass `graphoodSiteSchema` validation:
- Max 100 blocks per tenant
- Max 100 fields per block
- Unique block types
- Field type constraints enforced
- Reserved identifiers protected

**Validation location:** `src/shared/lib/tenant-site/schema-validation.ts`

---

## Current Limitations

**No Global Block Registry Yet:** Block schemas are stored per-tenant in `tenant_block_schemas.schema`. There's no central registry for creators to publish blocks to.

**Future Phase 6:** Create global `blocks` and `tenant_enabled_blocks` tables to enable:
- Creator API for block registration
- Marketplace discovery UI
- Block installation/uninstallation
- Approval workflow
- Pricing/monetization
- Analytics

See [docs/04-block-system-architecture.md](../../docs/04-block-system-architecture.md) for complete architecture documentation.

---

## Rules for AI Agents

1. **Never assume hardcoded blocks** - All blocks come from `tenant_block_schemas` table
2. **Always validate schemas** - Use `parseGraphoodSiteSchema()` before processing
3. **Respect revision system** - Check `expectedRevision` in save operations
4. **Handle stale drafts** - Catch `StaleTenantSiteDraftError` and prompt user to reload
5. **Validate before publish** - Run `buildSiteDocumentSchema()` validation
6. **Unknown blocks degrade gracefully** - Render `null` for unregistered block types, don't crash
7. **Follow application flow** - Client → Hook → Action → Service → Supabase

---

## Key Files

- Schema Types: `src/shared/lib/tenant-site/schema-types.ts`
- Schema Validation: `src/shared/lib/tenant-site/schema-validation.ts`
- Block Registry Service: `src/shared/lib/supabase/services/tenants/tenant-block-registry.service.ts`
- Site Page Service: `src/shared/lib/supabase/services/tenants/tenant-site-page.service.ts`
- Database Types: `src/shared/types/database.types.ts` (generated, don't edit)
- Migrations: `supabase/migrations/20260910090000_add_tenant_block_schemas.sql`
