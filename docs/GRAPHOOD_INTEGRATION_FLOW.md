# Graphood Integration Flow

This guide describes the active Graphood tenant-site, block-registry, reverse-proxy, and developer-API contracts found in the repository.

## Runtime Shape

The application keeps privileged writes behind the existing boundary:

`Client or external caller -> Hook/UI or route handler -> Server Action -> Supabase service -> Supabase`

Tenant-sensitive operations always resolve the tenant server-side and keep the `tenant_id` scope explicit. Draft site documents are private to authenticated tenant members; the public site API returns only `published_data`.

## 1. Block Registration Flow

`POST /api/v1/tenants/:tenantSlug/blocks` accepts either a tenant-manager session cookie or a live developer API key. A developer key is also checked against the tenant's owning system and active subscription.

```mermaid
flowchart LR
    S[Storefront or developer integration] --> R[POST /api/v1/tenants/:tenantSlug/blocks]
    R --> V[Validate slug, body size, and Zod block schema]
    V --> A{Authorization}
    A -->|Session cookie| M[Fetch user membership + tenant.manage]
    A -->|Authorization: Bearer API key| D[Resolve API key + tenant + subscription]
    M --> W[Upsert tenant_block_schemas]
    D --> W
    W --> DB[(Supabase/Postgres)]
    DB --> O[JSON: tenant, schema, updatedAt]

    classDef caller fill:#dbeafe,stroke:#2563eb,color:#172554;
    classDef route fill:#ede9fe,stroke:#7c3aed,color:#2e1065;
    classDef guard fill:#fef3c7,stroke:#d97706,color:#451a03;
    classDef db fill:#dcfce7,stroke:#16a34a,color:#14532d;
    classDef output fill:#fce7f3,stroke:#db2777,color:#500724;
    class S caller; class R route; class V,A,M,D guard; class W,DB db; class O output;
```

### Block registry contract

- Table: `tenant_block_schemas`
- Key: one row per `tenant_id`
- Public read: active tenants only
- Write: active tenant plus either membership permission `tenant.manage` or a verified developer Bearer key
- Body limit: 512 KiB
- Maximum registry size: 100 blocks; block types must be unique
- Field types: `text`, `textarea`, `number`, `color`, `select`, `array`

## 2. Content Creation and Publishing Flow

The editor loads `draft_data` first, falling back to `published_data` and then an empty Puck document. Every Puck change is normalized and queued for draft autosave. Publish first flushes the latest draft and then copies that draft into `published_data`.

```mermaid
flowchart LR
    E[Admin Editor / Puck] --> C[onChange]
    C --> N[normalizeTenantSiteDocument]
    N --> T[1 second draft debounce]
    T --> SA[saveSiteDraftAction]
    SA --> G[requireUser + requireMembership + tenant.manage]
    G --> SD[(tenant_site_pages.draft_data)]
    E --> P[onPublish]
    P --> F[Flush latest draft]
    F --> PS[publishSiteAction]
    PS --> PG[requireUser + membership + tenant.manage]
    PG --> PUB[Copy current draft_data to published_data]
    PUB --> DB[(Supabase/Postgres)]
    DB --> AT[published_at + updated_at]
    PUB --> API[Public site API reads published_data]

    classDef editor fill:#dbeafe,stroke:#2563eb,color:#172554;
    classDef action fill:#ede9fe,stroke:#7c3aed,color:#2e1065;
    classDef guard fill:#fef3c7,stroke:#d97706,color:#451a03;
    classDef draft fill:#ffedd5,stroke:#ea580c,color:#431407;
    classDef published fill:#dcfce7,stroke:#16a34a,color:#14532d;
    class E,C,N,T editor; class SA,PS,F action; class G,PG guard; class SD draft; class PUB,DB,AT,API published;
```

### Preview boundary

The editor's current implementation renders Puck in the editor surface (`iframe={{ enabled: false }}`), so preview changes remain local React state until autosave. The durable publish boundary is the `publishSiteAction` server action. Any embedded storefront preview that uses `postMessage` must accept only the expected local/deployed origin and expected iframe source, and must normalize the received document before rendering.

## 3. Public Rendering and Reverse Proxy Flow

There are two related public paths:

1. **JSON site feed:** `GET /api/tenants/:tenant/site` returns the active tenant's published Puck document.
2. **Tenant host proxy:** `src/proxy.ts` derives a tenant slug from `*.localhost` or `*.graphood.com`, rewrites to `/tenants/:tenant/*`, and the catch-all route forwards the request to the system's approved `base_launch_url`, adding `x-tenant-slug`. For `QUERY_PARAM` launch mode it also adds `tenantSlug` to the upstream query string.

```mermaid
flowchart LR
    C[External storefront client] --> H[Graphood proxy / tenant host header]
    H --> Q{Requested resource}
    Q -->|JSON site feed| API[GET /api/tenants/:tenant/site]
    API --> P[(tenant_site_pages.published_data)]
    P --> J[JSON payload: tenant, data, publishedAt]
    J --> R[Storefront renderer]
    Q -->|HTML, assets, or app route| RW[Rewrite /tenants/:tenant/*]
    RW --> U[Approved system base_launch_url]
    H -. x-tenant-slug .-> U
    U --> R

    classDef client fill:#dbeafe,stroke:#2563eb,color:#172554;
    classDef proxy fill:#ede9fe,stroke:#7c3aed,color:#2e1065;
    classDef api fill:#fef3c7,stroke:#d97706,color:#451a03;
    classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d;
    classDef render fill:#fce7f3,stroke:#db2777,color:#500724;
    class C client; class H,Q,RW,U proxy; class API api; class P,J data; class R render;
```

The JSON endpoint uses `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`. It never exposes drafts. The proxy allows only HTTPS `*.vercel.app` upstream targets, forwards a safe header allow-list, preserves selected response headers, and rewrites same-origin upstream redirects back to the incoming host.

## 4. Developer Management API Flow

The developer API is rooted at `/api/developer/v1/*`. Protected endpoints require `Authorization: Bearer <api-key>` and a tenant slug supplied in the `tenantSlug` query parameter, JSON body, or `x-tenant-slug` header. The context resolver hashes and verifies the key, checks that the tenant belongs to the key's system, requires an active subscription, and exposes subscription capabilities; feature-specific entitlements are enforced by the endpoint that owns the feature.

```mermaid
flowchart LR
    C[Developer client] --> H[Authorization: Bearer gh_sk_*]
    H --> API[/api/developer/v1/*]
    API --> CTX[withDeveloperContext]
    CTX --> K[Hash + verify API key]
    CTX --> T[Resolve tenantSlug]
    K --> X[Confirm key.system_id = tenant.system_id]
    T --> X
    X --> S[Require active subscription]
    S --> E[Endpoint handler]
    E --> DB[(Scoped Supabase service read)]
    DB --> OK[developerJson: { success: true, data }]
    CTX -->|gh_test_* + sandbox tenant| SB[Sandbox mock context]
    SB --> OK
    CTX --> ERR[Typed error mapping]
    ERR --> KO[developerJsonError: { success: false, error }]

    classDef client fill:#dbeafe,stroke:#2563eb,color:#172554;
    classDef auth fill:#fef3c7,stroke:#d97706,color:#451a03;
    classDef route fill:#ede9fe,stroke:#7c3aed,color:#2e1065;
    classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d;
    classDef error fill:#fee2e2,stroke:#dc2626,color:#450a0a;
    class C client; class H,CTX,K,T,X,S,SB auth; class API,E route; class DB,OK data; class ERR,KO error;
```

All protected developer responses use this envelope:

```json
{
  "success": true,
  "data": {}
}
```

Errors use the same top-level shape with a typed error code such as `INVALID_API_KEY`, `TENANT_NOT_ALLOWED`, `SUBSCRIPTION_INACTIVE`, or `RESOURCE_NOT_FOUND`.

## API Endpoint Inventory

Auth labels:

- **Public:** no user session or developer key required.
- **Developer Key:** `Authorization: Bearer ...`; protected context requires `tenantSlug`.
- **Session Cookie:** Supabase auth cookie; route delegates authorization to a server action or membership check.
- **Webhook Signature:** provider signature, not a browser/session auth flow.
- **Cron Bearer:** `Authorization: Bearer ${CRON_SECRET}`.

| Method | Endpoint route | Auth type | Request payload schema | Expected JSON response structure |
|---|---|---|---|---|
| GET | `/api/v1/tenants/:tenantSlug/blocks` | Public | No body; slug is 3-100 lowercase alphanumeric/hyphen characters | `{ tenant, schema, source: "tenant" | "default", updatedAt }` |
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

### Non-HTTP editor actions

These are Server Actions, not independently addressable REST endpoints:

| Action | Auth and input | Result |
|---|---|---|
| `saveSiteDraftAction` | Session Cookie; `{ tenantSlug, locale: "ar" | "en", data }`; requires active membership and `tenant.manage` | `{ success: true, page }` or `{ success: false, message }` |
| `publishSiteAction` | Session Cookie; `{ tenantSlug, locale }`; requires active membership and `tenant.manage` | `{ success: true, page, message }` or `{ success: false, message }` |
| `publishTenantSiteAction` | Session Cookie; `{ tenantSlug, locale, data }`; requires active membership and `tenant.manage` | `{ success: true, page, message }` or `{ success: false, message }` |
| `getTenantBlockSchemaAction` | Session/server context; validated tenant slug | `GraphoodSiteSchema`; defaults to the built-in registry when unavailable |

## Data Structure Contracts

### `schema` - block registry

This is the body shape for `POST /api/v1/tenants/:tenantSlug/blocks` and the response field returned by the block registry API. The recursive `arrayFields` shape allows nested editor fields.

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
- `select` fields require non-empty `{ label, value }` options and no other field type may define options.
- `array` fields require at least one nested field; non-array fields may not define `arrayFields`.
- The database stores the array in `tenant_block_schemas.schema` and records `updated_by`, `created_at`, and `updated_at`.

### `data` - canvas layout tree

`TenantSiteDocument` follows the Puck document shape. The editor normalizes every content item so its `id` is unique and mirrored into `props.id`.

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

### `published_data` - public site document

The public endpoint returns the published document under `data`; that nested object is the exact value stored in `tenant_site_pages.published_data`. Draft edits do not change this value until publish succeeds.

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

The database row also retains `draft_data`, `updated_by`, `created_at`, and `updated_at`. `GET /api/tenants/:tenant/site` intentionally omits those internal fields.

## Operational Notes

- Tenant host detection recognizes `tenant.localhost` in development and `tenant.graphood.com` in production; platform hosts are not treated as tenant hosts.
- Developer CORS is handled in `src/proxy.ts`; allowed local origins are restricted to port 3000 on `localhost` or `*.localhost`.
- API keys are hashed before lookup and their last-used timestamp is updated server-side. Raw keys are returned only at creation time by the authenticated system flow.
- Kashier processing verifies the signature before payment parsing, checks amount/currency, records idempotent webhook events, and provisions through atomic database RPCs.
- All JSON examples are representative valid contracts; response error bodies and HTTP status codes remain part of the route-specific behavior shown in the inventory.
