# Tenant Site Editor - Pre-MVP Implementation Plan

> **Status:** نسخة ما قبل الأولية - مجرد proof of concept
> **Goal:** تجربة الفكرة - شغل سطحي يشتغل فقط

---

## Phase 1: Database Setup ✅

### Migration
```sql
-- File: supabase/migrations/20261007000000_add_tenant_site_editor.sql
-- Status: Ready to apply
```

**What it does:**
- جدول `tenant_sites` لحفظ الـ draft و published content
- RLS policies: Members يقدروا يعدلوا، Public يقدروا يقروا المنشور
- One row per tenant

---

## Phase 2: Service Layer (Next)

### File: `src/shared/lib/supabase/services/tenant-site.service.ts`

**Functions needed:**
```typescript
// Get draft for editor
getTenantSiteDraft(tenantId: string)

// Save draft (auto-save)
updateTenantSiteDraft(tenantId: string, content: Data)

// Publish (copy draft → published)
publishTenantSite(tenantId: string, publishedBy: string)

// Get published for public store
getTenantSitePublished(tenantSlug: string)
```

---

## Phase 3: Actions Layer

### File: `src/shared/lib/actions/tenant-site.actions.ts`

**Actions needed:**
```typescript
updateSiteDraftAction(tenantId, content)
publishSiteAction(tenantId)
```

- Zod validation
- requireMembership check
- Call service functions

---

## Phase 4: Editor Integration

### Update: `src/app/[locale]/(dashboard)/(tenant)/[tenant_slug]/edit/[[...path]]/page.tsx`

**Changes:**
1. Load draft_content from database (via hook)
2. Pass to Puck as initial data
3. Auto-save draft every 30 seconds
4. Publish button → call publishSiteAction
5. Show success toast

---

## Phase 5: Public Store Page

### File: `src/app/[locale]/store/[tenant_slug]/page.tsx`

**What it does:**
- Fetch published_content from service
- Render Puck in view-only mode
- Show 404 if not published yet

---

## Out of Scope (Pre-MVP)

❌ Custom domains  
❌ Theme customization  
❌ Revision history  
❌ Preview mode  
❌ SEO meta tags  
❌ Analytics  
❌ Performance optimization  

**Focus:** Draft → Publish → Render. That's it.
