# Graphood — Complete Platform Overview

> **Purpose of this file:** a single, self-contained technical dossier of what Graphood *is* and how it is *actually built*, so that any engineer — human or AI — reading only this file can immediately understand the full platform: its product model, layered architecture, data model, request flows, billing pipeline, visual site editor, developer API, security model, and verification workflow.

**Quick facts**

| | |
|---|---|
| Product | Multi-tenant SaaS marketplace + workspace platform with visual site builder |
| Version | `0.2.2` (package.json) |
| Stack | Next.js **16.2.6** (App Router, proxy/middleware), React **19.2**, TypeScript 5, Supabase (PostgreSQL + RLS), Tailwind CSS 4, shadcn/ui |
| State | TanStack Query v5 (client) + Server Actions (mutations) + RSC prefetch |
| Payments | Kashier (production), signature-verified webhook, atomic RPC provisioning |
| Email | Resend (+ nodemailer fallback config) |
| i18n | `next-intl` — exactly `ar` (RTL) and `en` (LTR), default `en` |
| Domain model | Platform hosts **systems** (SaaS products); customers buy → get a **tenant** (workspace) with role-based **memberships** |
| License | Proprietary — © 2026 Graphood Inc. |

---

## 1. What Graphood is (domain model in one paragraph)

Graphood is an **ecosystem platform**, not a single app: developers publish SaaS **`systems`** (product definitions, each owned by a profile) to a marketplace; customers discover systems, check out with coupons, pay through **Kashier**, and receive a provisioned **`tenant`** (isolated workspace) with an **`OWNER` membership** and an active **`subscription`**. Inside a workspace, members are governed by roles (`OWNER`/`ADMIN`/`STAFF`/`MEMBER`) plus additive per-membership permission overrides. Tenants additionally own a **visual website** — a Puck-based drag-and-drop site editor whose published JSON document is served to storefronts (tenant subdomains / custom domains) through the platform edge proxy. Developers of systems get an authenticated **developer API** (`/api/developer/v1`) keyed by hashed, encrypted API keys.

### Core entity chain

```mermaid
erDiagram
    profiles     ||--o{ systems       : "owns (developer)"
    profiles     ||--o{ memberships   : "joins"
    profiles     ||--o{ platform_staff : "may serve as"
    systems      ||--o{ tenants       : "published product"
    systems      ||--o{ developer_api_keys : "has"
    systems      ||--o{ coupons       : "discounts"
    systems      ||--o{ tags          : "marketplace tagging"
    systems      ||--o{ feedback      : "system_feedback"
    tenants      ||--o{ memberships   : "workspace members"
    tenants      ||--|| tenant_site_pages : "site draft + published"
    tenants      ||--|| subscriptions : "one active plan"
    tenants      ||--o{ invitations   : "pending members"
    memberships  }o--|| subscriptions : "OWNER holds"
    orders       ||--|| subscriptions : "provisions"
    orders       }o--|| payments      : "attempts"
    orders       ||--o{ coupon_usages : "applied coupons"
    payments     ||--o{ payment_webhook_events : "idempotent events"
    memberships  ||--o{ audit_logs    : "activity"

    profiles {
        uuid id PK
        string email
        string preferred_locale
    }
    systems {
        uuid id PK
        uuid owner_id FK
        string name
        global_status status
        string launch_url_template
    }
    tenants {
        uuid id PK
        uuid system_id FK
        string slug UK
        global_status status
        jsonb site_data
    }
    memberships {
        uuid id PK
        uuid tenant_id FK
        uuid profile_id FK
        membership_role role
        text permissions_array "additive overrides"
    }
    subscriptions {
        uuid id PK
        uuid tenant_id FK
        subscription_status status
        date end_date
        string plan_name
    }
    orders {
        uuid id PK
        uuid profile_id FK
        uuid system_id FK
        order_status status
    }
```

**Database tables** (typed in the generated `src/shared/types/database.types.ts`, PostgREST 14.5): `profiles`, `systems`, `tenants`, `memberships`, `invitations`, `subscriptions`, `orders`, `payments`, `payment_webhook_events`, `developer_api_keys`, `coupons`, `coupon_usages`, `tags`, `audit_logs`, `platform_staff`, plus `tenant_site_pages`, `tenant_block_schemas`, `tenant_site_page_revisions` (site editor, see §6).

**Key enums:** `membership_role` (`OWNER|ADMIN|STAFF|MEMBER`), `subscription_status` (`ACTIVE|TRIAL|PAST_DUE|CANCELED|EXPIRED`), `order_status` (`PENDING|PAID|FAILED|CANCELED|REFUNDED`), `payment_status`, `billing_type_enum` (`FREE|ONE_TIME|SUBSCRIPTION`), `global_status` (`PENDING|ACTIVE|SUSPENDED|ARCHIVED|REJECTED`), `invitation_status`.

**Licensing models** per system (`src/shared/config/licensing.ts`): `SUBSCRIPTION` (recurring), `RESELLER` (one-time, resale rights), `EXCLUSIVE` (one-time, exclusive ownership).

**Plans** (`src/shared/config/plans.ts`): `STARTER` / `PRO` / `BUSINESS` with limits on `maxAdmins`, `maxMembers`, `maxStorage`, plus feature flags `hasReports`, `hasWordAssistant`, `api`. Limit enforcement is centralized in `requireSubscription` and `checkTenantLimit`.

---

## 2. The non-negotiable architecture: `Client → Hook → Action → Service → Supabase`

Every feature flows through the same five layers. Nothing may bypass a layer without a documented exception.

```mermaid
flowchart TB
    subgraph CLIENT["Client (browser)"]
        RC["React components<br/>src/app · src/features · src/components/ui"]
        H["Hooks (TanStack Query v5)<br/>src/shared/lib/hooks"]
    end

    subgraph SERVER["Server (Node)"]
        SA["Server Actions<br/>src/shared/lib/actions<br/>Zod parse · requireUser · membership/permission checks"]
        SVC["Supabase Services<br/>src/shared/lib/supabase/services<br/>queries · DTO shaping · typed writes"]
    end

    subgraph SB["Supabase (PostgreSQL)"]
        RLS["Row Level Security policies"]
        RPC["Atomic RPCs<br/>(payment processing / provisioning)"]
        T[("Tables + RLS")]
    end

    RC -->|"form input · toasts"| H
    H -->|"mutations: Server Action calls"| SA
    H -.->|"reads: browser anon client<br/>(documented read exception)"| SVC
    SA -->|"validated + authorized"| SVC
    SVC --> T
    SVC --> RLS
    SVC --> RPC

    style CLIENT fill:#1e293b,color:#e2e8f0,stroke:#38bdf8
    style SERVER fill:#0f172a,color:#e2e8f0,stroke:#34d399
    style SB fill:#14532d,color:#e2e8f0,stroke:#a78bfa
    style RC fill:#0ea5e9,color:#fff
    style H fill:#6366f1,color:#fff
    style SA fill:#10b981,color:#fff
    style SVC fill:#22c55e,color:#fff
    style RLS fill:#a78bfa,color:#fff
    style RPC fill:#c084fc,color:#fff
    style T fill:#8b5cf6,color:#fff
```

Layer responsibilities:

- **Client** — React components render UI, collect input, call hooks, show localized toasts. No server secrets, no privileged writes.
- **Hooks** — TanStack Query queries/mutations using canonical keys from `src/shared/lib/query/query-keys.ts` (`queryKeys`/`mutationKeys` factories). Call Server Actions for mutations; on success invalidate or optimistically update the *narrowest* affected key.
- **Actions** — `src/shared/lib/actions` (domains: auth, billing, contact, coupon, developer, invitations, memberships, platform-staff, profile, systems, tenants, admin, audit-logs). Parse Zod input, resolve the authenticated user (`requireUser`/`fetchUser`), check tenant membership + permissions, call one service, return `{ success: false, ... }` for expected failures.
- **Services** — `src/shared/lib/supabase/services` (admin, audit-logs, auth, billing, coupons, developer, invitations, memberships, order, platform-staff, profile, storage, subscriptions, systems, tags, tenants). Own all queries, selected columns, relation normalization, and typed DTO shaping. Accept a typed `SupabaseClient`.
- **Supabase clients** — `client.ts` (browser anon), `server.ts` (cookie-aware SSR), `admin.ts` (service-role, `server-only`). **RLS is the authorization backstop**; the admin client is restricted to already-authenticated server workflows, webhooks, and cron.

**Documented read exception:** hooks may call read services directly via the browser anon client (`useUser`, `useSystems`, membership/profile queries). All mutations still go through actions.

### Request routing and the proxy

`src/proxy.ts` (Next 16 middleware entry) is the platform's edge brain:

```mermaid
flowchart LR
    REQ["Incoming request<br/>(host + path)"] --> HOST{"host ∈ PLATFORM_HOSTS?<br/>graphood.com · app.graphood.com · localhost"}
    HOST -- no --> TENANT["Extract tenant slug from subdomain<br/>(pattern ^[a-z0-9-]+$)<br/>inject x-tenant-slug header"]
    HOST -- yes --> I18N["next-intl locale routing"]
    TENANT --> ROUTE{"tenant routing"}
    ROUTE -->|"store / site"| JSONFEED["Serve published<br/>site JSON feed"]
    ROUTE -->|"app traffic"| FWD["Forward to tenant<br/>upstream (proxy target)"]
    I18N --> AUTH["Supabase cookie session<br/>refresh + read"]
    AUTH --> GUARD{authenticated?}
    GUARD -- "no + non-public path" --> REDIR["→ /login"]
    GUARD -- "yes + /login,/register" --> REDIR2["→ dashboard"]
    AUTH --> CORS["Developer API CORS<br/>headers"]
    ROUTE --> DEVCORS["/api/developer/*"]

    style REQ fill:#64748b,color:#fff
    style HOST fill:#0ea5e9,color:#fff
    style TENANT fill:#8b5cf6,color:#fff
    style JSONFEED fill:#a78bfa,color:#fff
    style I18N fill:#f59e0b,color:#000
    style AUTH fill:#10b981,color:#fff
    style GUARD fill:#34d399,color:#000
    style REDIR fill:#ef4444,color:#fff
    style REDIR2 fill:#ef4444,color:#fff
    style CORS fill:#06b6d4,color:#fff
    style DEVCORS fill:#06b6d6,color:#fff
```

Public routes (no auth): `/`, `/home`, `/login`, `/register`, `/marketplace`, `/workspaces`, `/select-workspace`, `/invitations/accept`, auth callbacks. The proxy also honors profile `preferred_locale` and prefers the `host` header over `x-forwarded-host` (hardened to prevent platform-host spoofing).

---

## 3. Repository layout

```
src/
├── app/[locale]/            # Localized App Router routes
│   ├── (auth)/              #   login · register · forgot_password · reset-password
│   ├── (home)/              #   landing
│   ├── (main)/              # about · contact · faq · refund-policy · marketplace/
│   │                        # (systems/[system_id] · checkout/[order_id]) ·
│   │                        # onboarding · settings/[tab] ·
│   │                        # workspaces · invitations/accept
│   ├── (dashboard)/
│   │   ├── (tenant)/[tenant_slug]/dashboard/   # quickview · members · settings ·
│   │   │                                       # subscription · help
│   │   ├── (system)/developer/                 # systems (+add, [id]) · docs/
│   │   │                                       # (quick-start, authentication,
│   │   │                                       # endpoints, errors, …)
│   │   └── admin/            #   platform admin: logs · staff · systems
│   └── (editor)/site-editor/[tenant_slug]/     # Puck visual editor
├── app/api/
│   ├── developer/v1/        # health · me · tenant · memberships · subscription
│   │                        # (+ [...path] typed 404 catch-all)
│   ├── v1/tenants/[tenantSlug]/blocks  # public published-blocks feed
│   ├── tenants/[tenant]/site          # public published site JSON feed
│   ├── systems/             # public systems API
│   ├── cron/subscriptions/  # CRON_SECRET-protected subscription worker
│   └── webhooks/kashier/    # payment webhook (Node runtime, trusted)
├── features/                # billing hooks · developer api-keys UI
├── components/ui/           # shadcn primitives
└── shared/
    ├── lib/actions/         # Server Actions by domain
    ├── lib/hooks/           # TanStack Query hooks by domain
    ├── lib/supabase/        # client.ts · server.ts · admin.ts · services/
    ├── lib/schemas/         # Zod domain/public/input schemas
    ├── lib/auth/            # auth-context · guards/ · requires/
    ├── lib/query/           # query-keys.ts · query-client.ts
    ├── lib/tenant-site/     # block registry · renderer · schema translator
    ├── lib/site-contract/   # document · schema · protocol · preview-receiver · url-policy
    ├── lib/api/developer/   # with-developer-context · contracts · guards · sandbox
    ├── lib/kashier/         # checkout + webhook signature verification
    ├── lib/webhooks/        # graphood-publish-webhook (HMAC, revalidate)
    ├── lib/email/           # Resend config · localized system emails
    ├── lib/observability/   # visual-builder telemetry
    ├── lib/env/             # server-only Zod-validated env schemas
    └── config/              # plans · pricing · licensing · brand · site-data
supabase/
├── migrations/              # 14 migrations — full production schema (2026-08-15)
│                            # → hardening → tenant site pages/revisions
├── seed_sandbox_tenants.sql
└── config.toml
tests/                       # Jest: actions · routes · services
scripts/                     # manual verification (e.g. test-kashier-webhook.js)
```

Imports use the `@/*` → `src/*` alias; new files are kebab-case.

---

## 4. Authentication, roles, and permissions

- **Auth:** Supabase auth (password + OAuth). OAuth/password callback routes establish the session and sync `profiles`. The proxy refreshes/reads the cookie session on every request.
- **Server boundaries:** `requireUser(locale)` (redirecting) or `fetchUser` (nullable); `requireMembership` resolves membership server-side by tenant slug — never trust a client-provided slug, role, or permission.
- **Roles** (`src/shared/lib/schemas/public/role-permissions.ts`):

```mermaid
flowchart TD
    subgraph PLATFORM["Platform-level (platform_staff)"]
        SA["SUPER_ADMIN<br/>all permissions"]
        SUP["SUPPORT_AGENT<br/>admin_dashboard.read · tenant.read<br/>members.read · billing.read"]
    end
    subgraph TENANTROLES["Tenant membership roles"]
        OWNER["OWNER<br/>+ members.remove · transfer_ownership"]
        ADMIN["ADMIN"]
        STAFF["STAFF"]
        MEMBER["MEMBER<br/>tenant.read only"]
    end
    OWNER --> COMMON["tenant.manage · tenant.read · members.invite · members.read<br/>billing.manage · billing.read · dashboard.read"]
    ADMIN --> COMMON
    STAFF --> READ["tenant.read · members.read · billing.read · dashboard.read"]
    MEMBER -.-> READ

    style PLATFORM fill:#7c2d12,color:#fed7aa,stroke:#f97316
    style SA fill:#ea580c,color:#fff
    style SUP fill:#fb923c,color:#000
    style TENANTROLES fill:#1e1b4b,color:#e0e7ff,stroke:#818cf8
    style OWNER fill:#4338ca,color:#fff
    style ADMIN fill:#6366f1,color:#fff
    style STAFF fill:#818cf8,color:#000
    style MEMBER fill:#c7d2fe,color:#1e1b4b
    style COMMON fill:#22c55e,color:#fff
    style READ fill:#86efac,color:#052e16
```

Per-membership `permissions` arrays act as **additive overrides** on top of the role baseline. `hasPermission` (server) and `usePermission` (client) are the single check points. Tenant layouts must verify membership + `dashboard.read` before rendering protected UI.

- **Subscription gating:** `requireSubscription` and `checkTenantLimit` centralize plan status and feature/limit enforcement (tied to `PLAN_LIMITS`).

---

## 5. Marketplace, checkout, and billing (Kashier)

The purchase → provisioning pipeline is fully atomic and idempotent:

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant CH as Checkout client/action
    participant DB as Supabase
    participant K as Kashier
    participant WH as Webhook /api/webhooks/kashier
    participant RPC as Atomic SQL RPCs
    participant T as Tenant workspace

    C->>CH: purchase system (optional coupon)
    CH->>CH: Zod validate · authenticated user
    CH->>DB: check public/active system · existing order
    CH->>DB: apply coupon service (if any)
    CH->>DB: create pending order
    CH->>K: initiate payment
    K-->>C: hosted checkout
    C->>K: pays
    K->>WH: signed webhook
    WH->>WH: verify signature · validate payload
    WH->>DB: record idempotent webhook event
    WH->>RPC: process payment state (row locks)
    RPC->>DB: order → PAID
    RPC->>DB: provision subscription
    RPC->>DB: provision tenant + OWNER membership
    WH->>T: workspace ready
    Note over WH,RPC: duplicate/retry events are recovered,<br/>amount & currency are re-checked
```

- **Grace period:** 3-day `PAST_DUE` window before `EXPIRED`; expired tenants keep subscription-renewal access without redirect loops.
- **Cron worker:** `GET /api/cron/subscriptions`, protected by `Authorization: Bearer ${CRON_SECRET}`, uses the admin client to send expiry-warning emails (Resend, once — tracked by `last_expiry_warning_at`), mark `PAST_DUE`, and expire subscriptions.
- **Environment:** all Kashier keys (`KASHIER_MERCHANT_ID`, `KASHIER_API_KEY`, `KASHIER_SECRET_KEY`, `KASHIER_MODE`, `KASHIER_WEBHOOK_SECRET`) are Zod-validated server-only via `src/shared/lib/env/server.ts`.
- **Testing:** `tests/routes/kashier-webhook.test.ts`, `tests/services/process-kashier-payment.service.test.ts`, `tests/services/verify-kashier-webhook-signature.test.ts`, plus the manual `scripts/test-kashier-webhook.js`.

---

## 6. Visual site editor (Puck) and the storefront contract

Each tenant owns a website authored in a drag-and-drop editor and published as a **versioned JSON document**. The architecture is a strict two-pane live-preview flow with a hardened postMessage protocol.

### Blocks and documents

- **Block registry** (`src/shared/lib/tenant-site/block-registry.ts`) is the single source of truth: `hero`, `text-section`, `feature-grid`, `call-to-action` (in `tenant-site/blocks/`). Each block contributes its own `propsSchema`.
- **Document schema** (`src/shared/lib/site-contract/schema.ts`) is *generated* from the registry via `buildSiteDocumentSchema(enabledTypes)` — a Zod v4 discriminated union (registry is type-erased, so the union is asserted — a known zod v4 cast). `enabledTypes` can narrow a tenant to its configured block set (backed by the `tenant_block_schemas` table).
- **Drafts vs published:** `tenant_site_pages` stores `draft_data` and `published_data` JSONB per tenant (unique on `tenant_id`, both checked to be JSON objects), plus `revision` history in `tenant_site_page_revisions`.

### Live preview data flow

```mermaid
flowchart LR
    subgraph DASH["Graphood Dashboard (host page)"]
        PE["<Puck /> editor<br/>site-editor/[tenant_slug]"]
        PUB["Publish handler<br/>publishTenantSiteAction"]
    end

    subgraph IFRAME["Storefront Renderer (iframe)"]
        REC["preview-receiver.ts<br/>parsePreviewMessageV1"]
        NORM["normalizeTenantSiteDocument<br/>(sanitize)"]
        RENDER["Render state<br/>(local only, no DB writes)"]
    end

    subgraph SUPA["Supabase"]
        SITE[("tenant_site_pages<br/>draft_data / published_data")]
    end

    PE -- "postMessage<br/>PREVIEW_INIT / DOCUMENT_UPDATE<br/>{ version, type, payload: ctx+document }" --> REC
    REC -- "origin + source validated<br/>Zod strict parse" --> NORM --> RENDER
    REC -- "ACK / ERROR" --> PE
    PE -- "onPublish → Server Action" --> PUB
    PUB --> SITE
    PUB -- "HMAC publish webhook<br/>(3 attempts, 5s timeout)" --> EXT["External storefront<br/>revalidate"]

    style DASH fill:#1d4ed8,color:#fff,stroke:#93c5fd
    style PE fill:#3b82f6,color:#fff
    style PUB fill:#1e40af,color:#fff
    style IFRAME fill:#581c87,color:#f3e8ff,stroke:#c084fc
    style REC fill:#a855f7,color:#fff
    style NORM fill:#c084fc,color:#1e1b4b
    style RENDER fill:#e9d5ff,color:#581c87
    style SUPA fill:#065f46,color:#d1fae5,stroke:#34d399
    style SITE fill:#10b981,color:#fff
    style EXT fill:#f59e0b,color:#000
```

### Preview protocol (v1) security

Every message is a strict Zod-validated discriminated union: `PREVIEW_INIT`, `DOCUMENT_UPDATE`, `ACK`, `ERROR` — each carrying a `PreviewContext` (`tenantSlug`, `pagePath`, `sessionId`, `nonce`, `revision`). Receivers compare `event.origin` against **exact** allowed origins — tenant `localhost` in dev, `*.graphood.com` or the deployed `*.vercel.app` in production — and verify `event.source` is the expected iframe window. No other origin may update preview state. Preview changes are local to the iframe; only **Publish** writes to Supabase.

### Serving the published site

- `GET /api/tenants/[tenant]/site` — public JSON feed: validates the slug, resolves the tenant with the **admin client** (so a missing anonymous RLS policy cannot cause false 404s), requires `ACTIVE` status, and returns **only `published_data`** (drafts stay behind RLS).
- `GET /api/v1/tenants/[tenantSlug]/blocks` — public published-blocks feed.
- The edge proxy resolves tenant subdomains/custom domains and injects `x-tenant-slug` for upstream routing; `getTenantProxyTargetBySlug` decides forwarding vs. feed serving.
- On publish, an HMAC-signed revalidation webhook (`graphood-publish-webhook.ts`, max 3 attempts, 5s timeout) notifies external storefronts to refresh.

**Editor gotcha (learned the hard way):** Puck injects its own `props.id`; the registry/translator must account for it when mapping Puck documents to `SiteDocumentV1` components (see the site-editor refactor notes and `docs/03-site-editor-architecture-audit.md`).

---

## 7. Developer API (`/api/developer/v1`)

### Platform boundary: tenant context vs. system business data

The Graphood Developer API is the platform control-plane interface for secure
tenant isolation. The SDK built on top of this API is a typed client for the
same boundary; it does not create a separate data-access layer. Together, they
authenticate the caller, verify that the API key's system may access the
requested tenant, enforce subscription and API entitlements, and expose
platform-owned context such as the tenant, memberships, subscription, and
capabilities.

CRUD for a system's internal business data—products, customer orders, invoices,
workflows, reports, or other domain-specific records—belongs to that system.
The system's own backend, services, and database define and implement that
business logic, authorize each operation, and scope internal data access to
the verified tenant. Graphood does not provide a universal CRUD API for every
system's private data, and a tenant slug or API response must never be treated
as a substitute for the system's own authorization checks.

This separation is intentional: Graphood provides the secure multi-tenant
foundation and verified platform context, while each system owns its business
model and operations. Supported writes to Graphood-owned page configuration
and editor resources remain within the platform's scope; they do not turn
the API into a business-data CRUD service.

Systems expose machine access through scoped, key-authenticated endpoints:

- **Endpoints:** `health`, `me`, `tenant`, `memberships`, `subscription`; unknown paths hit the `[...path]` catch-all and return a **typed 404** in the standard error format.
- **Key model:** API keys are generated, **hashed** for verification and stored **encrypted**; the plaintext is displayed exactly once at creation. Client DTOs never expose key material.
- **Guard chain (`withDeveloperContext`)** — every route:

```mermaid
flowchart TD
    REQ["Authorization: Bearer <key>"] --> H["hash & verify key"]
    H --> SLUG["require x-tenant-slug header"]
    SLUG --> OWN["tenant belongs to key's system?"]
    OWN --> SUB{"active subscription<br/>+ API entitlement?"}
    SUB -- "yes" --> RESP["scoped service read<br/>standard JSON contract"]
    SUB -- "no" --> ERR["typed developer error format"]
    H -.->|"sandbox path<br/>(documented exception)"| SANDBOX["sandbox path"]

    style REQ fill:#475569,color:#fff
    style H fill:#2563eb,color:#fff
    style SLUG fill:#3b82f6,color:#fff
    style OWN fill:#1d4ed8,color:#fff
    style SUB fill:#f59e0b,color:#000
    style RESP fill:#10b981,color:#fff
    style ERR fill:#ef4444,color:#fff
    style SANDBOX fill:#a3a3a3,color:#000
```

- **CORS** is applied centrally in `src/proxy.ts` (allowed methods/headers incl. `x-tenant-slug`), never per-route.
- **Docs live in-product:** `/developer/docs/*` (quick-start, authentication, endpoints, errors, response format, changelog).
- **Contracts:** request/response/error shapes are codified in `src/shared/lib/api/developer/*-contract.ts` so the docs, handlers, and public SDK expectations cannot drift.

---

## 8. Data, validation, and error conventions

- The generated `Database` type drives all Supabase clients; select only fields the caller needs. **Never hand-edit** `database.types.ts`.
- Normalize relation results before validating DTOs (see membership services).
- Zod at every boundary: `safeParse` for expected user errors, `parse` where the established action treats malformed input as exceptional. Input schemas live in `src/shared/lib/schemas` (domain, `public/`, `inputs/`).
- Actions return `{ success: false, ... }` for validation/authorization/business failures; hooks translate these into localized `sonner` toasts and invalidate canonical keys.
- Services log non-secret context and throw database errors upward.
- **Secrets are server-only, always:** service-role key, webhook secrets, encrypted/hashed API keys, provider credentials. Server env is Zod-validated and cached in `src/shared/lib/env/server.ts` (imports `server-only`).

### Client cache discipline

Query defaults: `staleTime: 5m`, `gcTime: 30m`, no refetch on focus, **one** query retry, **no** mutation retries. Server components prefetch into the *same* canonical keys (`queryKeys` factories) and hydrate via `HydrationBoundary` (e.g., tenant layouts prefetch memberships). Always invalidate the narrowest affected domain key.

---

## 9. i18n, UI, and UX conventions

- Locales are exactly `ar` and `en`, default `en`, `localeDetection: false` (`src/i18n/routing.ts`). Messages: `src/i18n/messages/{ar,en}.json` — **both locales must be updated** for any user-facing copy.
- Locale-aware navigation via `src/i18n/navigation.ts`; layouts set `lang`, `dir` (RTL for Arabic), locale fonts (Cairo for Arabic, Roboto/Roboto Mono), `NextIntlClientProvider`.
- UI: Tailwind CSS 4 + shadcn/ui (Radix), Lucide + Tabler icons, `motion` (Framer) animations, `vaul` drawers, OKLCH color palettes. Route-local `_components/` organization is the rule.
- Forms: React Hook Form + Zod resolvers. Loading, empty, unauthorized, and failure states must be explicit and translated.
- RTL compliance uses logical `start`/`end` properties and a dynamic Arabic font.
- Emails are localized system templates sent via Resend.

---

## 10. Database security model

- The production schema/RLS lives in the **linked Supabase project**. The first migration (`20260815020000_full_production_schema.sql`) captures it; subsequent migrations are incremental hardening (payment provisioning, FK indexes, tenant logos bucket, tenant store/site routing, block schemas, page revisions). Do not assume the baseline recreates production, and **do not create migrations/RLS changes unless explicitly requested**.
- RLS is enabled across all public tables (profiles, systems, tenants, memberships, invitations, subscriptions, orders, payments, API keys, coupons, coupon usage, tags, audit logs) and storage objects. Policies enforce authenticated ownership or **active** tenant membership.
- Multi-tenant queries must carry an explicit `tenant_id` scope to satisfy RLS; rely on parameterized queries and Zod boundary validation — never string concatenation.
- Storage (avatars, tenant logos, system images) goes through the storage services and their actions; buckets/policies are database-managed.
- Privileged service-role writes are confined to: webhook processing (verified, idempotent), the cron worker (bearer-secret-protected), and server workflows that authenticate + authorize first.
- Audit logs + platform staff (`SUPER_ADMIN`, `SUPPORT_AGENT`) back the admin console (`/admin/logs`, `/admin/staff`, `/admin/systems`).

---

## 11. Testing and verification

```bash
npx tsc --noEmit        # typecheck
npm run lint            # eslint (next config)
npm run build           # production build
npm run test            # jest --runInBand
npm run test:coverage   # jest --coverage --runInBand
```

- Jest suites live in `tests/{actions,routes,services}`: order creation, tenant update, Kashier webhook + signature verification, payment processing, tenant site page service, tenant-site route, visual-builder contract.
- `scripts/test-kashier-webhook.js` and `req_test/api-test.http` are targeted manual checks.
- Do not claim tests passed without actually running them; do not run migrations or deploy Supabase changes as part of ordinary code work.
- Deployment (Vercel, DNS per `docs/graphood-vercel-dns.zone`) happens only with production migrations applied and webhook handling verified.

---

## 12. Canonical workflows (trace before you build)

1. **Profile update** — settings client → `useProfile` mutation → `updateProfileAction` (validate + `requireUser`) → profile service (server client) → hook invalidates `profiles.currentWithAvatar`.
2. **Workspace settings** — tenant settings client → `useTenant` → `updateTenantAction` (validate locale/slug + input; require user + membership + `tenant.manage`) → authorized admin write service → invalidate tenant key (or URL swap when slug changes).
3. **Tenant dashboard read** — tenant layout → `requireUser` → `requireMembership` → `dashboard.read` → service prefetch into canonical key → `HydrationBoundary` → client hooks read hydrated state.
4. **Marketplace purchase** — see the §5 sequence diagram.
5. **Developer API request** — see the §7 guard chain.
6. **Site publish** — Puck editor `onPublish` → `publishTenantSiteAction` → tenant site service persists `published_data` + revision → HMAC revalidation webhook to the external storefront.

---

## 13. Threat model summary

| Surface | Control |
|---|---|
| Client input | Zod validation at every action/route boundary; treat all input as untrusted |
| Tenant isolation | Server-side membership resolution + RLS row ownership; never trust slugs/roles from the client |
| Payment webhooks | Kashier signature verification, idempotent event recording, atomic RPCs with row locks, amount/currency re-checks |
| Preview iframe | Strict Zod protocol, origin + source validation, exact origin patterns |
| API keys | Hashed verification, encrypted storage, one-time plaintext display, tenant/system/subscription scoping |
| Secrets | `server-only` modules, Zod-validated env, no secrets in client DTOs |
| Cron | Bearer `CRON_SECRET` |
| CORS | Centralized in proxy, never per-route |

---

*Companion documents: `AGENTS.md` (agent working rules — read first before changing code), `docs/02-api-and-data-contracts.md` (exhaustive REST inventory + JSON contracts), `docs/03-site-editor-architecture-audit.md`, `docs/04-security-best-practices.md`, `docs/05-competitive-analysis.md`.*
