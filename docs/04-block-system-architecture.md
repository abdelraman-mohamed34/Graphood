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

## Phase 6: Global Block Registry Implementation

> **Status:** Phase 6a Complete (2026-10-04)
>
> The global block registry foundation is now live. Creators can register blocks via API, and tenants can install them from the marketplace.

### Implementation Status

| Phase | Description | Status |
|-------|-------------|--------|
| **6a** | Database schema, services, actions, Creator API | ✅ **Complete** |
| **6-A** | Site Editor Integration (connect to global registry) | 🔴 **Critical - Next** |
| **6-B** | React Query Hooks | 🔴 **Critical** |
| **6-C** | Default Blocks Seeding | 🔴 **Critical** |
| **6b** | Marketplace UI Components | 🟡 **Important** |
| **6c** | Admin Approval Workflow | 🟡 **Important** |
| **6-D** | Block Versioning | 🟡 **Important** |
| **6-E** | Rate Limiting & Quotas | 🟡 **Important** |
| **6-F** | Block Analytics | 🟢 **Enhancement** |
| **6-G** | Block Dependencies | 🟢 **Enhancement** |
| **6-H** | Block Preview/Screenshots | 🟢 **Enhancement** |
| **6-I** | Block Testing Sandbox | 🟢 **Enhancement** |

---

## Phase 6a: Foundation ✅ (Complete)

### Database Schema

**Migration:** `supabase/migrations/20261004090000_add_global_block_registry.sql`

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

**Tables Created:**
1. `blocks` - Global registry for creator-published blocks
   - Fields: id, creator_id, creator_system_id, type, label, description, category
   - Schema: JSONB (GraphoodBlockSchema format)
   - Metadata: status, version, pricing_model, price_cents
   - Analytics: install_count, rating
   
2. `tenant_enabled_blocks` - Installation tracking
   - Links tenants to installed blocks
   - Supports field_overrides (tenant customizations)
   - Auto-triggers for install_count management

**Security:**
- RLS policies for public read (approved blocks only)
- Creator-only read/write for pending blocks
- Tenant manager-only installation control
- Ownership verification on all mutations

### Services Layer

**Location:** `src/shared/lib/supabase/services/blocks/`

**blocks.service.ts** - Core block operations
```typescript
// Public marketplace
getApprovedBlocks(supabase, { category?, limit?, offset? })
searchBlocks(supabase, searchTerm, { limit?, offset? })
getBlockById(supabase, blockId)
getBlockByType(supabase, type)

// Creator operations
getBlocksByCreator(supabase, creatorId)
createBlock(supabase, blockInsert)
updateBlock(supabase, blockId, updates)
deleteBlock(supabase, blockId)

// Admin operations
approveBlock(supabase, blockId)
rejectBlock(supabase, blockId)
getPendingBlocks(supabase)
```

**tenant-enabled-blocks.service.ts** - Installation management
```typescript
getTenantEnabledBlocks(supabase, tenantId)
getTenantEnabledBlockTypes(supabase, tenantId) // For editor config
isBlockEnabledForTenant(supabase, tenantId, blockId)
enableBlockForTenant(supabase, { tenant_id, block_id, field_overrides })
disableBlockForTenant(supabase, tenantId, blockId)
updateTenantBlockOverrides(supabase, tenantId, blockId, overrides)
bulkEnableBlocks(supabase, tenantId, blockIds[])
```

### Actions Layer

**Location:** `src/shared/lib/actions/blocks/`

```typescript
createBlockAction(input, locale)              // Creator: register new block
getMarketplaceBlocksAction(filters, locale)   // Public: browse marketplace
getTenantEnabledBlocksAction(tenantSlug, locale)  // Tenant: list installed
enableBlockForTenantAction(tenantSlug, input, locale)  // Tenant: install
disableBlockForTenantAction(tenantSlug, blockId, locale) // Tenant: uninstall
```

**Permissions:**
- `createBlockAction` - requires authenticated user
- `enableBlockForTenantAction` - requires `tenant.manage` permission
- `disableBlockForTenantAction` - requires `tenant.manage` permission

### Creator API Endpoints

**Location:** `src/app/api/developer/blocks/`

**POST `/api/developer/blocks`**
- Register a new block (status: pending)
- Requires: API key + `blocks.create` entitlement
- Body: CreateBlockInput (type, label, schema, default_props, etc.)
- Returns: Created block with id

**GET `/api/developer/blocks`**
- List all blocks created by this API key's owner
- Returns: Array of blocks (all statuses)

**GET `/api/developer/blocks/[id]`**
- Get a specific block (ownership verified)

**PUT `/api/developer/blocks/[id]`**
- Update a pending block
- Requires: ownership + status must be 'pending'
- Returns: Updated block

**DELETE `/api/developer/blocks/[id]`**
- Delete a pending block
- Requires: ownership + status must be 'pending'

### Public Marketplace API

**Location:** `src/app/api/marketplace/blocks/`

**GET `/api/marketplace/blocks`**
- Browse approved blocks
- Query params: `category`, `search`, `limit`, `offset`
- Public endpoint (no auth required)

**GET `/api/marketplace/blocks/[type]`**
- Get a specific approved block by type
- Public endpoint

### Validation Schemas

**Location:** `src/shared/lib/schemas/blocks.schema.ts`

```typescript
createBlockInputSchema      // Creator API input validation
updateBlockInputSchema      // Block update validation
enableBlockInputSchema      // Installation input validation
blockFilterSchema          // Marketplace filters
blockApprovalInputSchema   // Admin approval (future)

// Field validation matches GraphoodFieldSchema
blockFieldSchema = {
  type: "text" | "textarea" | "number" | "color" | "select" | "array"
  label: string
  options?: Array<{label, value}>  // For select
  arrayFields?: Record<string, GraphoodFieldSchema>  // For array
  defaultValue?: string | number | Array<Record<string, unknown>>
}
```

### i18n Support

**Added to `en.json` and `ar.json`:**
- Marketplace UI (title, search, categories, states)
- Block details (install, version, pricing, rating)
- Creator dashboard (status labels, form fields)
- Form validation messages
- Toast notifications (success/error)
- Error codes (permission denied, not found, duplicate type)

---

## Phase 6-A: Site Editor Integration 🔴 (Critical - Next)

**Problem:** Site Editor currently reads from `tenant_block_schemas` (per-tenant JSONB), not the new global registry.

**Required Changes:**

### 1. Update Block Schema Loading

**File:** `src/shared/lib/actions/tenants/get-tenant-block-schema.action.ts`

```typescript
// OLD: Read from tenant_block_schemas.schema JSONB
const schema = await getTenantBlockSchemaService(supabase, tenantId);

// NEW: Read from tenant_enabled_blocks JOIN blocks
const enabledBlocks = await getTenantEnabledBlocks(supabase, tenantId);
const schema = enabledBlocks.map(eb => ({
  type: eb.blocks.type,
  label: eb.blocks.label,
  permissions: eb.blocks.schema.permissions,
  fields: mergeFieldOverrides(eb.blocks.schema.fields, eb.field_overrides)
}));
```

### 2. Update Puck Config Builder

**File:** `src/app/[locale]/(editor)/site-editor/_components/site-editor.tsx`

```typescript
// Use getTenantEnabledBlockTypes() instead of schema parsing
const enabledTypes = await getTenantEnabledBlockTypes(supabase, tenantId);
const config = buildPuckConfig(enabledTypes);
```

### 3. Update Site Renderer

**File:** `src/shared/lib/tenant-site/site-renderer.tsx`

```typescript
// Lookup blocks from tenant_enabled_blocks, not hardcoded registry
const block = await getBlockByType(supabase, component.type);
if (block && isBlockEnabledForTenant(supabase, tenantId, block.id)) {
  return renderBlock(block, component.props);
}
```

### 4. Migration Script

**Create:** `supabase/migrations/20261004100000_migrate_tenant_schemas_to_enabled_blocks.sql`

```sql
-- For each tenant with existing block schemas:
-- 1. Create corresponding blocks in global registry (if not exists)
-- 2. Insert into tenant_enabled_blocks
-- 3. Mark tenant_block_schemas for deprecation
```

---

## Phase 6-B: React Query Hooks 🔴 (Critical)

**Location:** `src/shared/lib/hooks/blocks/`

### Required Hooks

```typescript
// Marketplace browsing
useMarketplaceBlocks(filters?: BlockFilter)
  → Query: ['blocks', 'marketplace', filters]
  → Action: getMarketplaceBlocksAction

useBlockDetails(blockId: string)
  → Query: ['blocks', 'detail', blockId]
  → Fetch from marketplace API

// Tenant management
useTenantEnabledBlocks(tenantSlug: string)
  → Query: ['blocks', 'tenant', tenantSlug]
  → Action: getTenantEnabledBlocksAction

useEnableBlock(tenantSlug: string)
  → Mutation: invalidates ['blocks', 'tenant', tenantSlug]
  → Action: enableBlockForTenantAction

useDisableBlock(tenantSlug: string)
  → Mutation: invalidates ['blocks', 'tenant', tenantSlug]
  → Action: disableBlockForTenantAction

// Creator dashboard
useCreatorBlocks()
  → Query: ['blocks', 'creator', userId]
  → Fetch from developer API

useCreateBlock()
  → Mutation: invalidates ['blocks', 'creator', userId]
  → Action: createBlockAction
```

### Query Keys

**File:** `src/shared/lib/query-keys.ts`

```typescript
export const queryKeys = {
  // ... existing keys
  blocks: {
    all: ['blocks'] as const,
    marketplace: (filters?: BlockFilter) => 
      [...queryKeys.blocks.all, 'marketplace', filters] as const,
    detail: (id: string) => 
      [...queryKeys.blocks.all, 'detail', id] as const,
    tenant: (tenantId: string) => 
      [...queryKeys.blocks.all, 'tenant', tenantId] as const,
    creator: (creatorId: string) => 
      [...queryKeys.blocks.all, 'creator', creatorId] as const,
  },
};
```

---

## Phase 6-C: Default Blocks Seeding 🔴 (Critical)

**Problem:** New tenants need starter blocks to begin with.

**Migration:** `supabase/migrations/20261004110000_seed_default_blocks.sql`

```sql
-- Seed system-owned default blocks
INSERT INTO public.blocks (
  creator_id, 
  type, 
  label, 
  description,
  category,
  schema,
  default_props,
  status,
  version
) VALUES
  -- Hero Block
  (
    (SELECT id FROM auth.users WHERE email = 'system@graphood.com' LIMIT 1),
    'Hero',
    'Hero Section',
    'Large header with title, subtitle, and call-to-action',
    'layout',
    '{"type":"Hero","label":"Hero","fields":{"title":{"type":"text","label":"Title"},"subtitle":{"type":"textarea","label":"Subtitle"},"backgroundColor":{"type":"color","label":"Background Color"}}}'::jsonb,
    '{"title":"Welcome","subtitle":"","backgroundColor":"#ffffff"}'::jsonb,
    'approved',
    '1.0.0'
  ),
  -- TextSection Block
  (...),
  -- FeatureGrid Block
  (...),
  -- CallToAction Block
  (...);

-- Auto-enable default blocks for existing tenants
INSERT INTO public.tenant_enabled_blocks (tenant_id, block_id, field_overrides)
SELECT 
  t.id,
  b.id,
  '{}'::jsonb
FROM public.tenants t
CROSS JOIN public.blocks b
WHERE b.type IN ('Hero', 'TextSection', 'FeatureGrid', 'CallToAction')
ON CONFLICT (tenant_id, block_id) DO NOTHING;
```

---

## Phase 6b: Marketplace UI Components 🟡 (Important)

---

## Phase 6b: Marketplace UI Components 🟡 (Important)

### Pages to Build

**1. Marketplace Browse Page**
- Route: `/[locale]/marketplace/blocks`
- Features:
  - Grid/list view toggle
  - Category filters (layout, content, form, media, other)
  - Search bar
  - Sort by: popularity, newest, rating
  - Pagination
  - Block cards (preview image, title, description, installs, rating)
  - "Install" button (opens modal for tenant selection)

**2. Block Details Page**
- Route: `/[locale]/marketplace/blocks/[type]`
- Features:
  - Large preview image/video
  - Full description + README
  - Schema viewer (field definitions)
  - Live demo iframe
  - Installation instructions
  - Version history
  - Creator profile link
  - Reviews/ratings section
  - "Install to Tenant" action

**3. Tenant Block Management**
- Route: `/[locale]/[tenant_slug]/dashboard/blocks`
- Features:
  - List of installed blocks
  - "Browse Marketplace" button
  - Uninstall action
  - Field overrides editor
  - Usage analytics per block

**4. Creator Dashboard**
- Route: `/[locale]/developer/blocks`
- Features:
  - List creator's blocks (all statuses)
  - Status badges (pending, approved, rejected, deprecated)
  - "Create New Block" button
  - Edit/delete pending blocks
  - Analytics: installs, rating, revenue (if paid)

**5. Block Creation Form**
- Route: `/[locale]/developer/blocks/new`
- Features:
  - Type input (with uniqueness validation)
  - Label, description, category
  - Schema builder (visual field editor)
  - Default props JSON editor
  - Component code upload (optional)
  - Preview image upload
  - Version, pricing model, price

---

## Phase 6c: Admin Approval Workflow 🟡 (Important)

### Admin Pages

**1. Pending Blocks Review**
- Route: `/[locale]/admin/blocks/pending`
- Features:
  - List all pending blocks
  - Preview renderer
  - Schema inspector
  - Component code viewer (with security checks)
  - Approve/Reject buttons
  - Rejection reason field

**2. All Blocks Management**
- Route: `/[locale]/admin/blocks`
- Features:
  - Filter by status, category, creator
  - Bulk actions (approve, deprecate)
  - Edit any block (admin override)
  - Analytics dashboard

### Notification System

**Database Table:**
```sql
CREATE TABLE block_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  block_id UUID REFERENCES blocks(id),
  recipient_id UUID REFERENCES auth.users(id),
  type TEXT, -- 'approval_request', 'approved', 'rejected', 'installed'
  message TEXT,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

**Triggers:**
- On block creation → notify admins
- On approval → notify creator
- On rejection → notify creator with reason
- On installation → notify creator (optional)

---

## Phase 6-D: Block Versioning 🟡 (Important)

### Schema Changes

```sql
-- Add to blocks table
ALTER TABLE public.blocks ADD COLUMN changelog JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.blocks ADD COLUMN breaking_changes BOOLEAN DEFAULT FALSE;

-- Add to tenant_enabled_blocks
ALTER TABLE public.tenant_enabled_blocks 
  ADD COLUMN installed_version TEXT NOT NULL DEFAULT '1.0.0';
```

### Version Format

**Semantic Versioning:** `MAJOR.MINOR.PATCH`
- MAJOR: Breaking changes (schema changes, removed fields)
- MINOR: New features (new fields, backward compatible)
- PATCH: Bug fixes (no schema changes)

### Changelog Structure

```json
{
  "version": "2.1.0",
  "date": "2026-10-04T12:00:00Z",
  "changes": [
    "Added 'alignment' field for better control",
    "Fixed color picker default value"
  ],
  "breaking": false,
  "migration_notes": "No migration required"
}
```

### Upgrade Workflow

**1. Creator publishes new version:**
```typescript
POST /api/developer/blocks/[id]/versions
{
  version: "2.0.0",
  schema: {...}, // Updated schema
  breaking_changes: true,
  changelog: "..."
}
```

**2. Tenant sees upgrade notification:**
- Badge on installed block: "Update available"
- Shows changelog and breaking changes warning
- "Upgrade to v2.0.0" button

**3. Tenant upgrades:**
```typescript
PUT /api/tenant/blocks/[blockId]/upgrade
{
  target_version: "2.0.0"
}
```

**4. System behavior:**
- If `breaking_changes: false` → auto-upgrade (safe)
- If `breaking_changes: true` → require manual approval + data migration

---

## Phase 6-E: Rate Limiting & Quotas 🟡 (Important)

### Subscription-Based Limits

```typescript
// src/shared/lib/subscriptions/block-limits.ts
export const blockLimits = {
  FREE: {
    max_blocks_created: 2,
    max_installs_per_block: 100,
    max_storage_mb: 10, // For preview images
  },
  PRO: {
    max_blocks_created: 10,
    max_installs_per_block: -1, // Unlimited
    max_storage_mb: 100,
  },
  ENTERPRISE: {
    max_blocks_created: -1, // Unlimited
    max_installs_per_block: -1,
    max_storage_mb: 1000,
  },
};
```

### Rate Limiting

**Implementation:** Upstash Redis or Supabase Edge Functions

```typescript
// src/shared/lib/api/rate-limit.ts
export const blockApiLimits = {
  'POST /api/developer/blocks': {
    window: '1h',
    max: 10, // 10 blocks per hour
  },
  'PUT /api/developer/blocks/[id]': {
    window: '1h',
    max: 100, // 100 updates per hour
  },
  'GET /api/marketplace/blocks': {
    window: '1m',
    max: 60, // 60 requests per minute (public)
  },
};
```

### Quota Enforcement

**In `withDeveloperContext` middleware:**
```typescript
// Check block creation quota
const creatorBlockCount = await getBlocksByCreator(supabase, userId).length;
const limit = blockLimits[subscription.plan].max_blocks_created;

if (limit !== -1 && creatorBlockCount >= limit) {
  return NextResponse.json({
    success: false,
    error: 'Block creation limit reached for your plan',
    code: 'QUOTA_EXCEEDED',
  }, { status: 403 });
}
```

---

## Phase 6-F: Block Analytics 🟢 (Enhancement)

### Analytics Table

```sql
CREATE TABLE public.block_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  block_id UUID REFERENCES blocks(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL, -- 'install', 'uninstall', 'render', 'error'
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_block_analytics_block ON block_analytics(block_id, created_at DESC);
CREATE INDEX idx_block_analytics_tenant ON block_analytics(tenant_id, created_at DESC);
CREATE INDEX idx_block_analytics_event ON block_analytics(event_type);
```

### Tracked Events

1. **Installation:** When tenant enables a block
2. **Uninstallation:** When tenant disables a block
3. **Render:** When block appears on published site (sampled)
4. **Error:** When block fails to render
5. **Field Update:** When tenant modifies block props

### Creator Dashboard Metrics

```typescript
// src/app/[locale]/developer/blocks/_components/analytics-card.tsx
<AnalyticsCard>
  <Metric label="Total Installs" value={block.install_count} />
  <Metric label="Active Tenants" value={activeInstalls} />
  <Metric label="Avg. Rating" value={block.rating} />
  <Metric label="Render Count (7d)" value={renderCount} />
  <Metric label="Error Rate" value={errorRate} />
  <Chart type="line" data={installsOverTime} />
</AnalyticsCard>
```

---

## Phase 6-G: Block Dependencies 🟢 (Enhancement)

### Schema Extension

```sql
ALTER TABLE public.blocks ADD COLUMN dependencies JSONB DEFAULT '{}'::jsonb;

-- Example:
{
  "required": ["BaseLayout_v1", "IconLibrary_v2"],
  "optional": ["AnimationUtils_v1"]
}
```

### Installation Validation

```typescript
// Before enabling a block
const block = await getBlockById(supabase, blockId);
const deps = block.dependencies?.required || [];

for (const depType of deps) {
  const isInstalled = await isBlockEnabledForTenant(supabase, tenantId, depType);
  if (!isInstalled) {
    return {
      success: false,
      error: `Required dependency not installed: ${depType}`,
      code: 'MISSING_DEPENDENCY',
      missing: depType,
    };
  }
}
```

### Auto-Install Dependencies

**UI Flow:**
1. User clicks "Install Block X"
2. System detects missing dependencies
3. Shows modal: "This block requires: BaseLayout_v1, IconLibrary_v2"
4. "Install All" button installs dependencies first, then the block

---

## Phase 6-H: Block Preview/Screenshots 🟢 (Enhancement)

### Storage Bucket

```sql
-- Create storage bucket for block previews
INSERT INTO storage.buckets (id, name, public)
VALUES ('block-previews', 'block-previews', true);

-- RLS policies
CREATE POLICY "Anyone can view block previews"
ON storage.objects FOR SELECT
USING (bucket_id = 'block-previews');

CREATE POLICY "Creators can upload block previews"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'block-previews'
  AND auth.uid() IS NOT NULL
);
```

### Upload Endpoint

```typescript
// src/app/api/developer/blocks/[id]/preview/route.ts
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const formData = await req.formData();
  const file = formData.get('file') as File;
  
  // Validate: image, max 5MB
  if (!file.type.startsWith('image/')) {
    return NextResponse.json({ error: 'Must be an image' }, { status: 400 });
  }
  
  // Upload to storage
  const { data, error } = await supabase.storage
    .from('block-previews')
    .upload(`${params.id}/${Date.now()}.webp`, file, {
      contentType: 'image/webp',
      upsert: false,
    });
  
  // Update block.preview_url
  await updateBlock(supabase, params.id, {
    preview_url: data.path,
  });
  
  return NextResponse.json({ success: true, url: data.path });
}
```

### Image Optimization

- Resize to 800x600 (thumbnail) + 1920x1080 (full)
- Convert to WebP format
- Generate blurhash for lazy loading

---

## Phase 6-I: Block Testing Sandbox 🟢 (Enhancement)

### Temporary Preview API

```typescript
// POST /api/developer/blocks/preview
export async function POST(req: NextRequest) {
  const { schema, default_props, component_code } = await req.json();
  
  // Generate temporary preview ID (expires in 1 hour)
  const previewId = nanoid();
  
  // Store in Redis with TTL
  await redis.setex(
    `block_preview:${previewId}`,
    3600, // 1 hour
    JSON.stringify({ schema, default_props, component_code })
  );
  
  return NextResponse.json({
    preview_url: `/preview/${previewId}`,
    expires_at: Date.now() + 3600000,
  });
}
```

### Preview Renderer

```typescript
// src/app/preview/[id]/page.tsx
export default async function BlockPreviewPage({ params }: { params: { id: string } }) {
  const previewData = await redis.get(`block_preview:${params.id}`);
  
  if (!previewData) {
    return <div>Preview expired or not found</div>;
  }
  
  const { schema, default_props } = JSON.parse(previewData);
  
  return (
    <div className="sandbox">
      <GenericBlockRenderer
        type="Preview"
        props={default_props}
        schema={schema}
      />
    </div>
  );
}
```

**Benefits:**
- Creators can test blocks before submitting
- No database pollution with test blocks
- Sandboxed environment (iframe isolation)
- Share preview links with team for feedback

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

## Current Status vs. Marketplace Vision

| Component | Before Phase 6 | After Phase 6a | Target (Complete) |
|-----------|----------------|----------------|-------------------|
| **Block Storage** | Per-tenant JSONB | ✅ Global `blocks` table | ✅ Complete |
| **Creator API** | ❌ None | ✅ POST/GET/PUT/DELETE | ✅ Complete |
| **Marketplace Discovery** | ❌ None | ✅ GET /api/marketplace | 🟡 Needs UI |
| **Block Installation** | Manual schema edit | ✅ Install/uninstall actions | 🟡 Needs UI |
| **Approval Workflow** | ❌ None | 🟡 Pending status tracking | 🟡 Needs admin UI |
| **Site Editor Integration** | tenant_block_schemas | 🔴 Still uses old system | 🔴 **Critical blocker** |
| **React Hooks** | ❌ None | 🔴 Missing | 🔴 **Critical blocker** |
| **Default Blocks** | Hardcoded in code | 🔴 Not seeded to DB | 🔴 **Critical blocker** |
| **Component Rendering** | Generic renderer | ✅ Same (manual approval) | 🟢 Optional enhancement |
| **Pricing/Monetization** | ❌ None | ✅ Schema supports it | 🟢 Needs payment integration |
| **Analytics** | ❌ None | ✅ install_count tracking | 🟢 Needs full analytics |
| **Versioning** | ❌ None | ✅ Version field exists | 🟡 Needs upgrade workflow |
| **Dependencies** | ❌ None | 🟢 Not implemented | 🟢 Enhancement |
| **Preview/Screenshots** | ❌ None | ✅ preview_url field | 🟢 Needs storage + upload |
| **Testing Sandbox** | ❌ None | 🟢 Not implemented | 🟢 Enhancement |

---

## Implementation Priority Roadmap

### Week 1: Make it Work 🔴
**Goal:** Core integration - site editor uses global registry

1. **Phase 6-A: Site Editor Integration** (2 days)
   - Update getTenantBlockSchemaAction to read from tenant_enabled_blocks
   - Modify site-editor.tsx to use global registry
   - Update site renderer to lookup enabled blocks
   - Test: Create block, install to tenant, render in editor

2. **Phase 6-B: React Query Hooks** (1 day)
   - Implement all hooks with proper cache invalidation
   - Add query keys to query-keys.ts
   - Test: Install/uninstall blocks, verify cache updates

3. **Phase 6-C: Default Blocks Seeding** (1 day)
   - Write migration to seed Hero, TextSection, FeatureGrid, CallToAction
   - Auto-enable for existing tenants
   - Test: New tenant gets default blocks automatically

**Deliverable:** Existing site editor works with global registry + Creator API functional

---

### Week 2: Make it Usable 🟡
**Goal:** UI for marketplace, creator dashboard, tenant management

4. **Phase 6b: Marketplace UI** (3 days)
   - Browse page with filters, search, pagination
   - Block details page
   - Install modal
   - Test: Browse, search, view details, install to tenant

5. **Phase 6b: Tenant Block Management** (1 day)
   - Dashboard page showing installed blocks
   - Uninstall action
   - "Browse Marketplace" link
   - Test: View installed, uninstall, browse

6. **Phase 6b: Creator Dashboard** (2 days)
   - List creator's blocks
   - Create block form
   - Edit/delete pending blocks
   - Status tracking
   - Test: Create block, edit, submit, track status

**Deliverable:** Full UI for creators and tenants

---

### Week 3: Make it Production-Ready 🟡
**Goal:** Admin workflow, versioning, rate limiting

7. **Phase 6c: Admin Approval** (2 days)
   - Admin pending blocks page
   - Approve/reject actions
   - Notification system
   - Test: Submit block, admin reviews, creator gets notified

8. **Phase 6-D: Block Versioning** (2 days)
   - Version upgrade workflow
   - Breaking changes handling
   - Changelog system
   - Test: Creator updates block, tenant sees upgrade option

9. **Phase 6-E: Rate Limiting** (1 day)
   - Implement Redis rate limiting
   - Subscription quota checks
   - Test: Hit limits, verify enforcement

**Deliverable:** Production-ready marketplace with approval workflow

---

### Week 4+: Enhancements 🟢
**Goal:** Analytics, dependencies, previews, sandbox

10. **Phase 6-F: Block Analytics** (2 days)
    - Analytics table and tracking
    - Creator dashboard metrics
    - Charts and insights

11. **Phase 6-G: Block Dependencies** (1 day)
    - Dependency validation
    - Auto-install dependencies
    - Conflict detection

12. **Phase 6-H: Preview/Screenshots** (2 days)
    - Storage bucket setup
    - Upload endpoint
    - Image optimization
    - Gallery UI

13. **Phase 6-I: Testing Sandbox** (2 days)
    - Temporary preview API
    - Preview renderer
    - Share preview links

**Deliverable:** Enhanced marketplace with analytics and tooling

---

## Critical Blockers (Must Fix Before Production)

### 🔴 1. Site Editor Integration (Phase 6-A)
**Why Critical:** Without this, the global registry is disconnected from the actual site editor. Blocks created via API won't show up in the editor.

**Impact:** System is non-functional until fixed.

**Estimated Time:** 2 days

---

### 🔴 2. React Query Hooks (Phase 6-B)
**Why Critical:** All UI components need these hooks. Without them, we can't build the marketplace or tenant management pages.

**Impact:** Blocks all UI development.

**Estimated Time:** 1 day

---

### 🔴 3. Default Blocks Seeding (Phase 6-C)
**Why Critical:** New tenants need starter blocks. Without seeding, every tenant starts with zero blocks.

**Impact:** Poor new user experience, manual work required.

**Estimated Time:** 1 day

---

## Next Steps

**Immediate (This Week):**
1. ✅ Phase 6a complete - Review and merge
2. 🔴 Start Phase 6-A - Site Editor Integration
3. 🔴 Start Phase 6-B - React Query Hooks
4. 🔴 Start Phase 6-C - Default Blocks Seeding

**After Blockers Fixed:**
5. Begin Phase 6b - Marketplace UI
6. Begin Phase 6c - Admin Approval
7. Begin Phase 6-D/E - Versioning and Rate Limiting

**Future Iterations:**
8. Phases 6-F through 6-I (Analytics, Dependencies, Previews, Sandbox)

---

## References

- **Migration:** `supabase/migrations/20261004090000_add_global_block_registry.sql`
- **Services:** `src/shared/lib/supabase/services/blocks/`
- **Actions:** `src/shared/lib/actions/blocks/`
- **Schemas:** `src/shared/lib/schemas/blocks.schema.ts`
- **Creator API:** `src/app/api/developer/blocks/`
- **Marketplace API:** `src/app/api/marketplace/blocks/`
- **Types:** `src/shared/types/database.types.ts` (updated with blocks tables)
- **i18n:** `src/i18n/messages/{en,ar}.json` (updated with blocks keys)
- **Site Editor Audit:** `docs/03-site-editor-architecture-audit.md`
