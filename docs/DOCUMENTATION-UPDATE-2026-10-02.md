# Documentation Update Summary

**Date:** 2026-10-02  
**Task:** Inspect actual Supabase schema and update documentation to reflect true architecture

---

## What Was Done

### 1. Database Schema Inspection

Inspected the actual production database schema from:
- `src/shared/types/database.types.ts` (generated types)
- `supabase/migrations/20260910090000_add_tenant_block_schemas.sql`
- `supabase/migrations/20260905090000_add_tenant_site_pages.sql`

**Key Findings:**
- ✅ `tenant_block_schemas` table exists (stores JSONB array of block schemas per tenant)
- ✅ `tenant_site_pages` table exists (stores draft/published site documents)
- ❌ No global `blocks` table yet (marketplace registry not implemented)
- ❌ No `tenant_enabled_blocks` table yet (block installation tracking not implemented)

### 2. Architecture Clarification

**Confirmed Product Model:**
- Graphood is a **marketplace platform**, not a pre-built SaaS
- External systems/creators will register blocks via API
- Blocks are fetched dynamically from the database
- No hardcoded block registry in codebase

**Current State:**
- Block schemas stored per-tenant in `tenant_block_schemas.schema` (JSONB)
- Default schema includes `HeroSection` and `FixedBanner`
- Editor dynamically builds Puck config from database schemas
- Published sites render blocks by looking up schemas from database

### 3. Documentation Created/Updated

#### New Files Created:

1. **`.claude/rules/BLOCK-SYSTEM.md`** (Core rule document)
   - Concise reference for AI agents
   - Database schema overview
   - Application flow diagrams
   - Service/action reference
   - Validation rules
   - Key files listing

2. **`docs/04-block-system-architecture.md`** (Detailed architecture doc)
   - Complete database schema with SQL
   - Type definitions with examples
   - Current application flows (editor load, save, publish, render)
   - Services and actions reference
   - Security considerations
   - Phase 6 roadmap (global registry implementation)
   - Current gaps vs. marketplace vision

#### Updated Files:

3. **`CLAUDE.md`** (Project guide)
   - Added `BLOCK-SYSTEM.md` to core rules section
   - Added both new docs to extended documentation section
   - Highlighted BLOCK-SYSTEM as a core concept

4. **`docs/03-site-editor-architecture-audit.md`**
   - Updated Phase 5 status: "Decision: Not applicable"
   - Clarified that tenant-defined blocks aren't the right model
   - Added Phase 6 section pointing to global registry roadmap
   - Explained the true architectural evolution

---

## Key Insights Documented

### Current Implementation

**Tables:**
```
tenant_block_schemas (tenant_id PK, schema JSONB)
  ↓ stores array of GraphoodBlockSchema
  
tenant_site_pages (tenant_id UNIQUE, draft_data JSONB, published_data JSONB)
  ↓ stores TenantSiteDocument with revision tracking
```

**Flow:**
```
Editor Load: getTenantBlockSchemaAction → DB → buildPuckConfig
Save Draft: saveTenantSiteDraft → optimistic locking with revision
Publish: publishTenantSiteDraft → copy draft to published
Render: getTenantSitePage → lookup blocks → GenericBlockRenderer
```

### Future Phase 6: Global Marketplace

**Proposed Tables:**
```
blocks (global registry for creator-published blocks)
  - id, creator_id, type, schema, component_code
  - status (pending/approved), pricing, analytics
  
tenant_enabled_blocks (installation tracking)
  - tenant_id, block_id, field_overrides
```

**Required Work:**
1. Create global registry tables
2. Build Creator API (`POST /api/developer/blocks`)
3. Build Marketplace Discovery UI
4. Implement approval workflow
5. Add component code sandboxing
6. Migrate from per-tenant schemas to global registry

---

## Documentation Structure (Updated)

```
CLAUDE.md
  ├── Core Rules
  │   ├── ARCHITECTURE.md
  │   ├── AUTH.md
  │   ├── DATA.md
  │   ├── BLOCK-SYSTEM.md  ← NEW (core concept)
  │   ├── API-SECURITY.md
  │   ├── SITE-EDITOR.md
  │   ├── I18N.md
  │   ├── WORKFLOWS.md
  │   ├── SECURITY.md
  │   ├── TESTING.md
  │   └── CHECKLIST.md
  │
  └── Extended Documentation
      ├── docs/03-site-editor-architecture-audit.md  ← UPDATED (Phase 5/6)
      └── docs/04-block-system-architecture.md  ← NEW (detailed reference)
```

---

## For Future AI Agents

**When working with blocks, remember:**

1. **No hardcoded registry** - All blocks come from `tenant_block_schemas` table
2. **Dynamic everything** - Schemas, configs, and rendering are runtime-generated
3. **Validate always** - Use `parseGraphoodSiteSchema()` before processing
4. **Respect revisions** - Handle `StaleTenantSiteDraftError` gracefully
5. **Degrade gracefully** - Unknown block types render `null`, don't crash
6. **Read BLOCK-SYSTEM.md first** - Before touching anything block-related

**When planning Phase 6:**

- Review `docs/04-block-system-architecture.md` for complete roadmap
- Consider security implications of custom component code
- Plan migration strategy from per-tenant to global registry
- Design Creator API with approval workflow in mind

---

## Files Modified (This Session)

**New:**
- `.claude/rules/BLOCK-SYSTEM.md`
- `docs/04-block-system-architecture.md`

**Updated:**
- `CLAUDE.md`
- `docs/03-site-editor-architecture-audit.md`

**No code changes** - This was purely a documentation/architecture clarification task.

---

## Next Steps (Recommended)

1. **Review Documentation** - Team reviews new architecture docs for accuracy
2. **Validate Product Vision** - Confirm marketplace model aligns with business goals
3. **Plan Phase 6** - Prioritize global registry implementation
4. **Design Creator API** - Define block registration payload and approval workflow
5. **Sandbox Strategy** - Decide on custom component code approach (pre-compiled vs. runtime)

---

## Type Checking

✅ `npx tsc --noEmit` - Zero errors (no code changes, documentation only)
