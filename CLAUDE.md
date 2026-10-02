# Graphood Project Guide

Graphood is a Next.js 16 App Router multi-tenant SaaS marketplace where users own or join workspace tenants that publish systems. The platform includes subscriptions, developer APIs, billing integration (Kashier), and a live site editor with iframe-based preview.

## Core Architecture

**Application Flow (non-negotiable):**

```
Client → Hook → Action → Service → Supabase
```

- **Client:** React components render UI, call hooks, display localized toasts
- **Hooks:** TanStack Query wrappers in `src/shared/lib/hooks`, use canonical keys from `query-keys.ts`
- **Actions:** Server Actions in `src/shared/lib/actions`, validate Zod input, check auth/permissions, call services
- **Services:** Database operations in `src/shared/lib/supabase/services`, shape DTOs, handle queries
- **Supabase:** Browser client (`client.ts`), server client (`server.ts`), admin client (`admin.ts`)

Read exceptions exist (e.g., `useUser`, `useSystems` call services directly from hooks). Mutations must go through actions.

## Key Directories

- `src/app/[locale]`: App Router routes with locale prefix (`ar`|`en`)
- `src/app/api`: Route handlers for developer API, webhooks, cron
- `src/shared/lib/actions`: Domain server actions (auth, billing, memberships, tenants, etc.)
- `src/shared/lib/hooks`: Client query/mutation hooks grouped by domain
- `src/shared/lib/supabase/services`: Database services by domain
- `src/shared/lib/schemas`: Zod schemas; `database.types.ts` is generated, don't hand-edit
- `src/shared/lib/auth`: Auth context, `requireUser`, `requireMembership`, permission checks
- `src/components/ui`: Reusable UI primitives
- `src/features`: Feature-specific components
- `supabase`: Migrations (baseline is no-op; production schema lives in Supabase)

Use `@/*` alias for imports (maps to `src/*`). Keep domain code in existing domain directories.

## Authentication & Authorization

- `src/proxy.ts`: Locale routing, session refresh, redirects, developer API CORS
- Server boundaries: Use `requireUser(locale)` or `fetchUser` for nullable auth
- Tenant access: `requireMembership(tenantSlug)` then `hasPermission`/`usePermission`
- Roles: `SUPER_ADMIN`, `SUPPORT_AGENT`, `OWNER`, `ADMIN`, `STAFF`, `MEMBER` (see `rolePermissions`)
- Subscription checks: `requireSubscription`, `checkTenantLimit`
- RLS enforces row-level ownership; always validate identifiers server-side

## Data & Validation

- Use generated `Database` type with Supabase clients
- Validate action input with Zod schemas (`safeParse` for expected errors, `parse` for exceptions)
- Actions return `{ success: false, ... }` for business failures
- Hooks translate results to localized `sonner` toasts and invalidate canonical keys
- Keep secrets (API keys, webhook secrets, service-role keys) server-only

## Live Site Editor Architecture

Two-pane preview flow:

1. **Dashboard Editor:** Hosts `<Puck />`, sends `postMessage({ type: "PUCK_PREVIEW_UPDATE", data })` to storefront iframe on every `onChange`
2. **Storefront Iframe:** Listens for `PUCK_PREVIEW_UPDATE`, sanitizes with `normalizeTenantSiteDocument`, re-renders preview locally (no DB write)
3. **Publish:** User clicks Publish → `publishTenantSiteAction` → saves to `tenants.site_data`

**Origin validation:** PostMessage targets must match tenant localhost (dev) or `*.graphood.com`/`*.vercel.app` (prod). Verify `event.origin` and `event.source`.

## Billing & API Security

- **Developer API:** `/api/developer` routes use `withDeveloperContext` (Bearer auth, API key verification, tenant scope, subscription check)
- **Kashier webhook:** Validates signatures, uses service-role client, records idempotent events, calls atomic SQL RPCs
- **Cron:** Protected by `Authorization: Bearer ${CRON_SECRET}`, uses admin client
- Preserve idempotency, amount/currency checks, row locks

## i18n & UI

- Locales: `ar` (RTL), `en` (default)
- Messages: `src/i18n/messages/{ar,en}.json`
- Use `src/i18n/navigation.ts` helpers for locale-aware routing
- Query defaults: `staleTime: 5m`, `gcTime: 30m`, no focus refetch, 1 retry
- Always use `queryKeys`/`mutationKeys` factories and invalidate narrowest affected keys
- Forms use React Hook Form + Zod resolvers
- Maintain RTL compliance (logical properties, dynamic fonts)

## Common Workflows

**Profile update:**
Client → `useProfile` mutation → `updateProfileAction` (validate, `requireUser`) → profile service → invalidate `profiles.currentWithAvatar`

**Tenant settings:**
Client → `useTenant` → `updateTenantAction` (validate, `requireUser`, `requireMembership`, `tenant.manage`) → tenant service → invalidate tenant key

**Tenant dashboard read:**
Layout → `requireUser` → `requireMembership` → `dashboard.read` → prefetch into canonical key → `HydrationBoundary` → client hooks

**Marketplace purchase:**
Checkout action → validate order → check system/existing order → apply coupon → create pending order → initiate payment; Kashier webhook later provisions subscription/tenant/membership atomically

**Developer API request:**
Route → `withDeveloperContext` → verify API key/context → check subscription/API entitlement → scoped service read → JSON response

## Verification Commands

```bash
npx tsc --noEmit
npm run lint
npm run build
```

No unit test runner configured. Manual tests: `scripts/test-kashier-webhook.js`, `req_test/api-test.http`.

## Safe Task Checklist

1. Read AGENTS.md and inspect route/hook/action/service/schema/query key
2. Trace existing neighboring workflow before abstracting
3. Preserve `Client → Hook → Action → Service → Supabase` flow
4. Validate inputs and auth at server boundary; rely on RLS
5. Update both locale messages (`ar`, `en`) for user-facing changes
6. Update query cache behavior (invalidate narrowest keys)
7. Run proportionate typecheck/lint/build or targeted script
8. Inspect `git diff` and `git status`

## Security Essentials

- Enforce explicit `tenant_id` scopes in multi-tenant contexts
- Treat all Action input as untrusted; use parameterized queries
- Verify webhook signatures; enforce idempotency on external integrations
- Keep API secrets, webhook keys, service-role keys server-only
- Validate postMessage `event.origin` against expected tenant origins

## UI Quality

- Provide explicit loading states, keyboard navigation, localized toasts
- Use RTL-safe logical properties (`start`/`end`)
- Server components for route data; `"use client"` only for interactivity
- Keep loading, empty, unauthorized, failure states explicit and translated
