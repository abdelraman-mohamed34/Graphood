# Graphood API & Data Contracts Reference

> **What this file is:** the exhaustive REST endpoint inventory and JSON data-contract
> reference for the Graphood platform. Architecture, request flows, and diagrams live in
> `docs/01-graphood-overview.md` — this file only codifies the *exact* wire contracts:
> methods, auth, request schemas, response shapes, and validation limits.
>
> Verified against the repository on 2026-09-30.

## Scope and ownership boundary

The Graphood Developer API and the SDK built on it are the platform boundary
for tenant isolation and verified tenant context. They authenticate API keys,
confirm that a system can access the requested tenant, enforce subscription and
API entitlements, and expose platform-owned resources such as tenant details,
memberships, subscriptions, and capabilities.

CRUD for internal business data belongs to the system that owns that domain.
Products, customer orders, invoices, workflows, reports, and other system-specific
records must be modeled and managed by the system's own backend, services, and
database. The system must authorize each operation and scope internal data
access to the verified tenant. This API is therefore not a universal CRUD
surface for every system's private data; the separation is deliberate and keeps platform
concerns independent from business logic.

Supported writes to Graphood-owned page configuration and editor resources
remain within the platform's scope. These operations do not extend Graphood's
responsibility to a system's internal business data.

## Auth label legend

- **Public:** no user session or developer key required.
- **Developer Key:** `Authorization: Bearer ...`; protected context requires `tenantSlug` (query parameter, JSON body, or `x-tenant-slug` header).
- **Session Cookie:** Supabase auth cookie; route delegates authorization to a server action or membership check.
- **Webhook Signature:** provider signature, not a browser/session auth flow.
- **Cron Bearer:** `Authorization: Bearer ${CRON_SECRET}`.

## 1. REST endpoint inventory

| Method | Endpoint route | Auth type | Request payload schema | Expected JSON response structure |
|---|---|---|---|---|
| GET | `/api/v1/tenants/:tenantSlug/blocks` | Public | No body; slug is 3-100 lowercase alphanumeric/hyphen characters | `{ tenant, schema, source: "tenant" \| "default", updatedAt }` |
| POST | `/api/v1/tenants/:tenantSlug/blocks` | Developer Key or Session Cookie | `{ "schema": GraphoodSiteSchema }`; max 512 KiB; max 100 unique blocks; strict Zod fields | `{ tenant, schema, updatedAt }` |
| GET | `/api/tenants/:tenant/site` | Public | No body; active tenant slug | `{ tenant, data: TenantSiteDocument, publishedAt }` |
| GET | `/api/developer/v1` | Public | No body | `{ success: true, data: { name, version, status, message, links } }` |
| GET | `/api/developer/v1/health` | Public | No body | `{ success: true, data: { status, version, timestamp, latencyMs, checks: { api, database } } }`; HTTP 503 when database check fails |
| GET | `/api/developer/v1/me` | Developer Key | No body; tenant slug in query, JSON body, or `x-tenant-slug` header | `{ success: true, data: { system, tenant, subscription, capabilities } }` |
| GET | `/api/developer/v1/tenant` | Developer Key | No body; tenant context required | `{ success: true, data: { tenant: { id, name, slug, status, email, phone, country, city, timezone, branding } } }` |
| GET | `/api/developer/v1/memberships` | Developer Key | No body; tenant context required | `{ success: true, data: { memberships: [{ id, role, permissions, status, user, joinedAt, createdAt }] } }` |
| GET | `/api/developer/v1/subscription` | Developer Key | No body; tenant context required | `{ success: true, data: { subscription: { plan, status, licenseType, billingInterval }, capabilities: { api, reports, wordAssistant } } }` |
| GET/POST/PUT/PATCH/DELETE | `/api/developer/:path*` (unknown path catch-all) | Public route handler | No endpoint-specific payload | `{ success: false, error: { code: "RESOURCE_NOT_FOUND", message: "Developer API endpoint not found" } }` with HTTP 404 |
| POST | `/api/systems` | Session Cookie | `createSystemSchema`: name, description, optional readme, pricing/currency, tags, launch URL/type, visibility | `{ system: { id }, apiKey }` with HTTP 201; validation errors are `{ error: "VALIDATION_ERROR", issues }` |
| PATCH | `/api/systems/:systemId` | Session Cookie | UUID path; partial `systemUpdateSchema`; publication `status` is ignored by the action | `{ success: true, pendingReview }`; validation errors are `{ error: "VALIDATION_ERROR", issues }` |
| GET/HEAD/POST/PUT/PATCH/DELETE/OPTIONS | `/tenants/:tenant/[[...path]]` (internal rewritten tenant host route) | Public proxy | Safe forwarded headers; body for write methods; tenant comes from host/query/header routing hint | Upstream status/body with selected headers; errors are plain text 404/502 responses |
| POST | `/api/webhooks/kashier` | Webhook Signature | `{ event, data }`; `data` must match payment schema; `x-kashier-signature` required for `pay` events | `OK` (HTTP 200) on accepted/duplicate/non-actionable events; `{ error }` on rejection; `{ error: "WEBHOOK_PROCESSING_FAILED", stage }` on retryable processing failure |
| GET | `/api/cron/subscriptions` | Cron Bearer | No body; exact `Authorization: Bearer ${CRON_SECRET}` | `{ warningsSent, markedPastDue, expired }` |

Notes:

- All protected developer API responses use the envelope `{ "success": true, "data": ... }`;
  errors use the same top-level shape with a typed error code such as
  `INVALID_API_KEY`, `TENANT_NOT_ALLOWED`, `SUBSCRIPTION_INACTIVE`, or
  `RESOURCE_NOT_FOUND`.
- The public JSON site feed uses
  `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` and never
  exposes drafts.
- The tenant host proxy allows only HTTPS `*.vercel.app` upstream targets,
  forwards a safe header allow-list, preserves selected response headers, and
  rewrites same-origin upstream redirects back to the incoming host. Developer
  CORS is handled centrally in `src/proxy.ts`.

## 2. Non-HTTP editor actions (Server Actions)

These are Server Actions, not independently addressable REST endpoints:

| Action | Auth and input | Result |
|---|---|---|
| `saveSiteDraftAction` | Session Cookie; `{ tenantSlug, locale: "ar" \| "en", data }`; requires active membership and `tenant.manage` | `{ success: true, page }` or `{ success: false, message }` |
| `publishSiteAction` | Session Cookie; `{ tenantSlug, locale }`; requires active membership and `tenant.manage` | `{ success: true, page, message }` or `{ success: false, message }` |
| `publishTenantSiteAction` | Session Cookie; `{ tenantSlug, locale, data }`; requires active membership and `tenant.manage` | `{ success: true, page, message }` or `{ success: false, message }` |
| `getTenantBlockSchemaAction` | Session/server context; validated tenant slug | `GraphoodSiteSchema`; defaults to the built-in registry when unavailable |

## 3. Data structure contracts

### 3.1 `schema` — tenant block registry

Body shape for `POST /api/v1/tenants/:tenantSlug/blocks` and the `schema` field
in its response. The recursive `arrayFields` shape allows nested editor fields.
Stored in `tenant_block_schemas.schema` (one row per `tenant_id`, with
`updated_by`, `created_at`, `updated_at`).

```json
{
  "schema": [
    {
      "type": "HeroSection",
      "label": "Hero section",
      "permissions": {
        "allowDrag": true,
        "allowDelete": true
      },
      "fields": {
        "title": {
          "type": "text",
          "label": "Title",
          "defaultValue": "Welcome to our storefront"
        },
        "subtitle": {
          "type": "textarea",
          "label": "Subtitle",
          "defaultValue": "A flexible Graphood block"
        },
        "backgroundColor": {
          "type": "color",
          "label": "Background color",
          "defaultValue": "#e5e7eb"
        }
      }
    },
    {
      "type": "FeatureGrid",
      "label": "Feature grid",
      "permissions": {
        "allowDrag": true,
        "allowDelete": true
      },
      "fields": {
        "title": {
          "type": "text",
          "label": "Title"
        },
        "items": {
          "type": "array",
          "label": "Items",
          "arrayFields": {
            "title": {
              "type": "text",
              "label": "Item title"
            },
            "description": {
              "type": "textarea",
              "label": "Item description"
            }
          },
          "defaultValue": [
            {
              "title": "Quality",
              "description": "Carefully selected products."
            }
          ]
        }
      }
    }
  ]
}
```

Validation details:

- Block `type`, field names, and nested field names use identifier validation and reject reserved prototype names.
- Block types are unique within the registry.
- Field types are exactly: `text`, `textarea`, `number`, `color`, `select`, `array`.
- `select` fields require non-empty `{ label, value }` options and no other field type may define options.
- `array` fields require at least one nested field; non-array fields may not define `arrayFields`.
- Body limit: 512 KiB; maximum registry size: 100 blocks.
- Write access: active tenant plus either membership permission `tenant.manage` or a verified developer Bearer key. Public read: active tenants only.

### 3.2 `data` — canvas layout tree (`TenantSiteDocument`)

`TenantSiteDocument` follows the Puck document shape. The editor normalizes
every content item so its `id` is unique and mirrored into `props.id`.

```json
{
  "root": {
    "props": {}
  },
  "content": [
    {
      "type": "Hero",
      "props": {
        "id": "hero",
        "eyebrow": "YOUR STORE",
        "title": "Build a storefront your customers remember",
        "description": "Present your products, services, and story in one polished place.",
        "buttonLabel": "Shop now",
        "buttonUrl": "#products",
        "backgroundColor": "#e5e7eb",
        "textColor": "#111827"
      },
      "id": "hero"
    },
    {
      "type": "FeatureGrid",
      "props": {
        "id": "features",
        "title": "Why customers choose us",
        "items": [
          {
            "title": "Quality",
            "description": "Carefully selected products and reliable service."
          },
          {
            "title": "Simple",
            "description": "A clear buying experience from start to finish."
          }
        ]
      },
      "id": "features"
    }
  ],
  "zones": {}
}
```

`zones` is optional and is represented as a map of zone names to arrays of block records. The empty document is `{ "root": { "props": {} }, "content": [] }`.

### 3.3 `published_data` — public site document

The public endpoint returns the published document under `data`; that nested
object is the exact value stored in `tenant_site_pages.published_data`. Draft
edits do not change this value until publish succeeds.

```json
{
  "tenant": "demo-store",
  "data": {
    "root": {
      "props": {}
    },
    "content": [
      {
        "type": "Hero",
        "props": {
          "id": "hero",
          "eyebrow": "DEMO STORE",
          "title": "Everyday goods, thoughtfully chosen",
          "description": "A published storefront document rendered by the tenant client.",
          "buttonLabel": "Browse products",
          "buttonUrl": "/products",
          "backgroundColor": "#e5e7eb",
          "textColor": "#111827"
        },
        "id": "hero"
      },
      {
        "type": "CallToAction",
        "props": {
          "id": "contact-cta",
          "title": "Need help choosing?",
          "description": "Contact the demo-store team.",
          "buttonLabel": "Contact us",
          "buttonUrl": "/contact",
          "backgroundColor": "#f3f4f6"
        },
        "id": "contact-cta"
      }
    ]
  },
  "publishedAt": "2026-09-12T09:30:00.000Z"
}
```

The database row also retains `draft_data`, `updated_by`, `created_at`, and
`updated_at`. `GET /api/tenants/:tenant/site` intentionally omits those
internal fields.

## 4. Tenant site serving (contract-level notes)

- `slug.graphood.com` / `slug.localhost` hosts are rewritten by `src/proxy.ts`
  to `/tenants/{slug}/*`.
- **First-party storefront page** (`src/app/tenants/[tenant]/page.tsx`, added
  2026-09-30): serves the tenant host root path by rendering `published_data`
  through the same `blockRegistry` components the editor uses
  (`site-renderer.tsx`), with `revalidate = 60`. Unknown block types degrade to
  a skipped item (warned server-side, never a 500); empty or malformed
  documents render the default storefront document.
- **External system proxy** (`/tenants/:tenant/[[...path]]`): when the tenant's
  system has an approved `base_launch_url` (HTTPS `*.vercel.app` only), other
  paths are reverse-proxied there with `x-tenant-slug` (or `tenantSlug` query
  parameter for `QUERY_PARAM` launch mode).

All JSON examples above are representative valid contracts; error bodies and
HTTP status codes are part of the route-specific behavior shown in the
inventory.
