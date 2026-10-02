# Common Workflows

## Profile Update

```
Client
  → useProfile mutation
    → updateProfileAction
      → validate input (Zod)
      → requireUser
      → profile service
        → Supabase update
  → invalidate profiles.currentWithAvatar
  → show toast
```

## Tenant Settings Update

```
Client
  → useTenant mutation
    → updateTenantAction
      → validate input (Zod)
      → requireUser
      → requireMembership(tenantSlug)
      → check permission: tenant.manage
      → tenant service
        → Supabase update
  → invalidate tenant key
  → show toast
```

## Tenant Dashboard Read

```
Layout (Server Component)
  → requireUser
  → requireMembership
  → check permission: dashboard.read
  → prefetch data into canonical key
  → wrap in HydrationBoundary
    → Client components use hooks
      → read from cache
```

## Marketplace Purchase

```
Client
  → checkout action
    → validate order (Zod)
    → check system exists
    → check existing order
    → apply coupon (if any)
    → create pending order
    → initiate payment with Kashier
      → return payment URL

[User completes payment externally]

Kashier webhook
  → validate signature
  → verify idempotency
  → provision subscription/tenant/membership atomically (SQL RPC)
  → send confirmation email
```

## Developer API Request

```
HTTP Request
  → /api/developer route
    → withDeveloperContext
      → verify API key
      → load tenant context
      → check subscription
      → check API entitlement
    → scoped service read
      → Supabase query with tenant_id filter
  → JSON response
```

## Site Preview Update

```
Dashboard Editor
  → Puck onChange
    → postMessage({ type: "PUCK_PREVIEW_UPDATE", data })
      → Storefront iframe
        → validate origin
        → normalizeTenantSiteDocument
        → render preview (client-side only)

[No database write until publish]
```

## Site Publish

```
Dashboard Editor
  → Publish button click
    → publishTenantSiteAction
      → requireUser
      → requireMembership
      → check permission: site.manage
      → normalize site document
      → save to tenants.site_data
  → invalidate tenant site key
  → show success toast
```
