# Architecture Rules

## Project Overview

Graphood is a Next.js 16 App Router multi-tenant SaaS marketplace where users own or join workspace tenants that publish systems. The platform includes subscriptions, developer APIs, and billing integration (Kashier).

## Core Application Flow (non-negotiable)

```
Client → Hook → Action → Service → Supabase
```

- **Client:** React components render UI, call hooks, display localized toasts
- **Hooks:** TanStack Query wrappers in `src/shared/lib/hooks`, use canonical keys from `query-keys.ts`
- **Actions:** Server Actions in `src/shared/lib/actions`, validate Zod input, check auth/permissions, call services
- Actions return the local structured success/failure shape and keep client cache invalidation in hooks. Use `revalidatePath` only where an existing action already uses that pattern.
- **Services:** Database operations in `src/shared/lib/supabase/services`, shape DTOs, handle queries
- **Supabase:** Browser client (`client.ts`), server client (`server.ts`), admin client (`admin.ts`)

**Read exceptions exist** (e.g., `useUser`, `useSystems` call services directly from hooks). **Mutations must go through actions.**

## Directory Structure

- `src/app/[locale]`: App Router routes with locale prefix (`ar`|`en`)
- `src/app/api`: Route handlers for developer API, webhooks, cron
- `src/shared/lib/actions`: Domain server actions (auth, billing, memberships, tenants, etc.)
- `src/shared/lib/hooks`: Client query/mutation hooks grouped by domain
- `src/shared/lib/supabase/services`: Database services by domain
- `src/shared/lib/schemas`: Zod schemas; use the generated `src/shared/types/database.types.ts` and don't hand-edit it
- `src/shared/lib/auth`: Auth context, `requireUser`, `requireMembership`, permission checks
- `src/components/ui`: Reusable UI primitives
- `src/features`: Feature-specific components
- `supabase`: Migrations (baseline is no-op; production schema lives in Supabase)

## Import Rules

- Use `@/*` alias for imports (maps to `src/*`)
- Keep domain code in existing domain directories
- Never hand-edit `src/shared/types/database.types.ts` (generated)

## Component Rules

- Server components for route data
- `"use client"` only for interactivity
- Keep loading, empty, unauthorized, failure states explicit and translated
