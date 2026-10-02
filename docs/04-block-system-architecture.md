# Graphood Block System Architecture

> **Status:** Production (2026-10-02)
>
> This document describes the actual database schema and architecture for Graphood's dynamic block system, where external systems/creators register blocks via API.

---

## Core Product Model

**Graphood is a marketplace platform, not a pre-built SaaS:**

- External systems/creators **register blocks** into Graphood's database via API
- Graphood acts as **infrastructure + dynamic runtime renderer**
- Tenants **discover and enable** blocks from the marketplace
- Graphood **fetches blocks from DB** and renders them dynamically

**There is NO hardcoded block registry in the codebase.** All blocks come from the database.

---

## Database Schema (Actual Production Tables)

### 1. `tenant_block_schemas` Table

**Purpose:** Stores the block configuration (enabled block types + field schemas) per tenant.

**Schema:**
```sql
CREATE TABLE public.tenant_block_schemas (
  tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  schema JSONB NOT NULL DEFAULT '[]'::JSONB,  -- Array of GraphoodBlockSchema
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tenant_block_schemas_schema_array CHECK (jsonb_typeof(schema) = 'array')
);
```

**Type Definition:**
```typescript
// GraphoodBlockSchema structure stored in schema column
type GraphoodBlockSchema = {
  type: string;                    // Block type identifier (e.g., "HeroSection", "TestimonialCarousel")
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
  options?: Array<{ label: string; value: string }>;        // For select fields
  arrayFields?: Record<string, GraphoodFieldSchema>;         // For array fields
  defaultValue?: string | number | Array<Record<string, unknown>>;
};

type GraphoodSiteSchema = GraphoodBlockSchema[];  // Stored in tenant_block_schemas.schema
```

**Access Control:**
- Public read for ACTIVE tenants
- Write restricted to tenant OWNER/ADMIN or members with `tenant.manage` permission

**Current State:**
- Currently stores **tenant-specific block configurations**
- Default schema includes: `HeroSection`, `FixedBanner`
- Will be expanded to reference a global block registry (see Phase 6 plan below)

---

### 2. `tenant_site_pages` Table

**Purpose:** Stores draft and published site documents for each tenant.

**Schema:**
```sql
CREATE TABLE public.tenant_site_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  draft_data JSONB NOT NULL DEFAULT '{}'::JSONB,       -- TenantSiteDocument (working draft)
  published_data JSONB NOT NULL DEFAULT '{}'::JSONB,   -- TenantSiteDocument (live site)
  revision INTEGER NOT NULL DEFAULT 0,                 -- Optimistic locking counter
  published_at TIMESTAMPTZ,
  published_by UUID REFERENCES public.profiles(id),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tenant_site_pages_draft_data_object CHECK (jsonb_typeof(draft_data) = 'object'),
  CONSTRAINT tenant_site_pages_published_data_object CHECK (jsonb_typeof(published_data) = 'object')
);
```

**Type Definition:**
```typescript
type TenantSiteDocument = {
  version: string;  // e.g., "1"
  root: {
    props?: Record<string, Json>;  // Page-level props (backgroundColor, etc.)
  };
  content: SiteComponent[];        // Top-level blocks
  zones: Record<string, SiteComponent[]>;  // Named zones (header, footer, etc.)
};

type SiteComponent = {
  type: string;                    // Matches GraphoodBlockSchema.type
  id: string;                      // Unique component instance ID
  props: Record<string, Json>;     // Field values matching the schema
};
```

**Access Control:**
- Read restricted to tenant members
- Write handled through server actions with permission checks

**Revision System:**
- `revision` column implements optimistic locking
- Prevents concurrent edit conflicts
- Incremented on every save
- Throws `StaleTenantSiteDraftError` if revision mismatch detected

---

## Current Application Flow

### 1. Editor Load Flow

```
Site Editor Page
  ↓
getTenantBlockSchemaAction(tenantSlug)
  ↓
getTenantBlockSchemaService(supabase, tenantId)
  ↓
SELECT schema FROM tenant_block_schemas WHERE tenant_id = ?
  ↓
Parse & validate with parseGraphoodSiteSchema()
  ↓
Return GraphoodSiteSchema (array of block definitions)
  ↓
buildPuckConfig(schema) - converts to Puck editor config
  ↓
Render Puck editor with available blocks
```

### 2. Site Rendering Flow

```
Published Tenant Site (/{tenant}/*)
  ↓
getTenantSitePage(supabase, tenantId)
  ↓
SELECT published_data FROM tenant_site_pages WHERE tenant_id = ?
  ↓
Parse TenantSiteDocument
  ↓
For each component in content/zones:
  - Lookup block type in tenant_block_schemas
  - Render with GenericBlockRenderer or registered Component
```

### 3. Save Draft Flow

```
Site Editor (onChange debounced)
  ↓
saveSiteDraftAction(data, expectedRevision)
  ↓
saveTenantSiteDraft(supabase, { tenantId, data, expectedRevision })
  ↓
UPDATE tenant_site_pages 
  SET draft_data = ?, revision = revision + 1
  WHERE tenant_id = ? AND revision = expectedRevision
  ↓
If rows affected = 0: throw StaleTenantSiteDraftError
  ↓
Return updated page with new revision
```

### 4. Publish Flow

```
Site Editor (Publish button)
  ↓
publishSiteAction(tenantSlug)
  ↓
Validate draft_data with buildSiteDocumentSchema()
  ↓
publishTenantSiteDraft(supabase, { tenantId, userId })
  ↓
UPDATE tenant_site_pages
  SET published_data = draft_data,
      published_at = NOW(),
      published_by = ?
  WHERE tenant_id = ? AND revision = ?
  ↓
Invalidate cache keys
  ↓
Return published page
```

---

## Services & Actions

### Core Services

**Location:** `src/shared/lib/supabase/services/tenants/`

1. **`tenant-block-registry.service.ts`**
   - `getTenantBlockSchemaService(supabase, tenantId)` - Fetch tenant's block schema
   - `upsertTenantBlockSchemaService(supabase, { tenantId, schema, updatedBy })` - Save schema

2. **`tenant-site-page.service.ts`**
   - `getTenantSitePage(supabase, tenantId)` - Fetch site page (draft + published)
   - `saveTenantSiteDraft(supabase, { tenantId, data, expectedRevision })` - Save draft with optimistic locking
   - `publishTenantSiteDraft(supabase, { tenantId, userId })` - Publish current draft

### Core Actions

**Location:** `src/shared/lib/actions/tenants/`

1. **`get-tenant-block-schema.action.ts`**
   - Fetches tenant's block schema
   - Falls back to `defaultGraphoodSiteSchema` if not found

2. **`save-site-draft.action.ts`** (inferred)
   - Validates input
   - Calls `saveTenantSiteDraft` service
   - Returns structured response with revision

3. **`publish-site.action.ts`** (inferred)
   - Validates draft against schema
   - Calls `publishTenantSiteDraft` service
   - Invalidates cache

---

## Phase 6: Planned Global Block Registry

**Current limitation:** Block schemas are stored per-tenant in `tenant_block_schemas.schema` (JSONB array). There's no global registry for creators to publish blocks to.

### Proposed Schema Extension

```sql
-- Global block registry (creators publish here)
CREATE TABLE public.blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES auth.users(id),
  creator_system_id UUID REFERENCES systems(id),  -- If creator is a system owner
  
  type TEXT NOT NULL UNIQUE,  -- "TestimonialCarousel_v2"
  label TEXT NOT NULL,
  description TEXT,
  category TEXT,  -- "Layout", "Content", "Form", "Media"
  
  schema JSONB NOT NULL,  -- GraphoodBlockSchema fields definition
  default_props JSONB NOT NULL,
  
  -- Component rendering (optional)
  component_code TEXT,  -- Sandboxed React component as string
  preview_url TEXT,     -- Screenshot/preview image
  
  -- Marketplace metadata
  status TEXT NOT NULL DEFAULT 'pending',  -- pending | approved | rejected | deprecated
  version TEXT NOT NULL DEFAULT '1.0.0',
  pricing_model TEXT,  -- free | one_time | subscription
  price_cents INTEGER DEFAULT 0,
  
  -- Analytics
  install_count INTEGER DEFAULT 0,
  rating NUMERIC(3,2),
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tenant installations (which blocks are enabled per tenant)
CREATE TABLE public.tenant_enabled_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  block_id UUID NOT NULL REFERENCES blocks(id),
  
  field_overrides JSONB,  -- Optional: hide fields, change labels
  
  installed_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(tenant_id, block_id)
);

CREATE INDEX idx_blocks_status ON blocks(status);
CREATE INDEX idx_blocks_category ON blocks(category);
CREATE INDEX idx_tenant_enabled_blocks_tenant ON tenant_enabled_blocks(tenant_id);
```

### Migration Strategy

**Phase 6a: Create Global Registry**
1. Add `blocks` and `tenant_enabled_blocks` tables
2. Migrate default blocks from `defaultGraphoodSiteSchema` into `blocks` table
3. Keep `tenant_block_schemas` as-is (backward compatibility)

**Phase 6b: Update Services**
1. Create `getGlobalBlocks()` service - fetch from `blocks` table
2. Create `getTenantEnabledBlocks()` - join with `tenant_enabled_blocks`
3. Create `installBlock()` / `uninstallBlock()` actions

**Phase 6c: Creator API**
1. `POST /api/developer/blocks` - register new block (manual approval required)
2. `GET /api/developer/blocks` - list creator's blocks
3. `PUT /api/developer/blocks/:id` - update block

**Phase 6d: Deprecate tenant_block_schemas**
1. All tenants use global registry + enabled blocks
2. `tenant_block_schemas` becomes legacy/migration-only

---

## Security Considerations

### 1. Schema Validation

All block schemas MUST pass `graphoodSiteSchema` validation:
- Max 100 blocks per tenant
- Max 100 fields per block
- Unique block types
- Field type constraints (select must have options, array must have arrayFields)
- Reserved identifier protection

### 2. Component Code Sandboxing

If allowing custom component code (Phase 6), implement:
- **Server-side pre-compilation** (safest) - Creator submits code, Graphood compiles/reviews, stores output
- **Web Worker sandbox** (client-side) - eval() in isolated worker, postMessage for props
- **Manual approval** (current approach) - Graphood team reviews all component code before approval

### 3. Access Control

- **Block creation:** Authenticated users with valid API keys
- **Block approval:** Graphood admin/staff only
- **Block installation:** Tenant OWNER/ADMIN
- **Site editing:** Tenant members with appropriate permissions

### 4. Data Validation

- All `draft_data` and `published_data` validated against tenant's enabled block schemas
- Unknown block types are silently ignored during rendering (degradation, not crash)
- Field values validated according to field type constraints

---

## Current Gaps vs. Marketplace Vision

| Component | Current State | Target State |
|-----------|---------------|--------------|
| **Block Storage** | Per-tenant JSONB array | Global `blocks` table |
| **Creator API** | ❌ None | POST /api/developer/blocks |
| **Marketplace Discovery** | ❌ None | Browse/search UI |
| **Block Installation** | Manual schema edit | Install/uninstall actions |
| **Approval Workflow** | ❌ None | Pending → Approved flow |
| **Component Rendering** | Generic renderer only | Sandboxed custom components |
| **Pricing/Monetization** | ❌ None | Free/Paid blocks |
| **Analytics** | ❌ None | Install count, ratings |

---

## Next Steps

1. **Review this document** - Confirm architecture aligns with product vision
2. **Design Creator API** - Define registration payload, approval workflow
3. **Implement Phase 6a** - Create global registry tables
4. **Build Creator Dashboard** - UI for block submission/management
5. **Implement Marketplace UI** - Tenant block discovery/installation
6. **Sandbox Strategy** - Decide on custom component code approach

---

## References

- **Schema Types:** `src/shared/lib/tenant-site/schema-types.ts`
- **Schema Validation:** `src/shared/lib/tenant-site/schema-validation.ts`
- **Block Registry Service:** `src/shared/lib/supabase/services/tenants/tenant-block-registry.service.ts`
- **Site Page Service:** `src/shared/lib/supabase/services/tenants/tenant-site-page.service.ts`
- **Migration:** `supabase/migrations/20260910090000_add_tenant_block_schemas.sql`
- **Site Editor Audit:** `docs/03-site-editor-architecture-audit.md`
