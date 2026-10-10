# Graphood Agent Guide

These are the repository-wide instructions for coding agents. Read this file first, then read the specialized rules in [`.claude/rules`](.claude/rules) that match the work. A nearer `AGENTS.md` takes precedence for its directory.

## Project contract

Graphood is a Next.js 16 App Router, TypeScript, multi-tenant SaaS marketplace. Users own or join workspace tenants that publish systems. The platform also includes subscriptions and orders, developer systems and API keys, invitations, storage, platform administration, email, and Kashier billing.

The application flow is non-negotiable:

`Client -> Hook -> Action -> Service -> Supabase`

- Client components render UI, collect input, call hooks, and show translated feedback. They must not contain server secrets or privileged writes.
- Hooks use the canonical TanStack Query keys and call Server Actions for mutations. Existing browser-hook-to-read-service patterns are allowed for established read flows.
- Actions are the server boundary: validate input, authenticate, check membership and permissions, then call a service.
- Services own Supabase queries, business operations, relation normalization, and DTO shaping.
- Supabase clients are selected by boundary: browser `client.ts`, cookie-aware server `server.ts`, and server-only service-role `admin.ts`.

Do not bypass a layer or introduce a second data flow without documenting the exception. Before changing Next-specific code, read the relevant installed guide under [`node_modules/next/dist/docs`](node_modules/next/dist/docs), currently starting with `index.md`.

## Required boundaries

- Treat every Action and route input as untrusted. Validate it with the nearest Zod schema.
- Use `requireUser(locale)` for redirecting authenticated boundaries and `fetchUser` for nullable auth contexts.
- For tenant work, resolve membership server-side with `requireMembership`, check the required permission, and scope every database operation by the resolved `tenant_id`. RLS remains a defense-in-depth backstop.
- Never trust client-provided tenant IDs, slugs, roles, permissions, API keys, or subscription state.
- Keep service-role keys, webhook/cron secrets, encrypted API-key material, and provider credentials server-only.
- Verify webhook signatures and idempotency before changing payment or subscription state. Preserve amount/currency checks, row locks, and atomic RPC behavior.

## UI, routing, and data rules

- Supported locales are `en` (default) and `ar` (RTL). Use `src/i18n/navigation.ts` for locale-aware navigation and update both message files for user-facing copy.
- Use server components for route data and auth checks; use `"use client"` only for interactivity. Keep loading, empty, unauthorized, and error states explicit and localized.
- Use logical `start`/`end` layout properties and preserve keyboard accessibility and localized `sonner` feedback.
- Use generated `src/shared/types/database.types.ts`; never hand-edit it. Use parameterized Supabase queries and select only fields needed by the caller.
- Use `queryKeys`/`mutationKeys` factories and invalidate the narrowest affected cache keys.
- Do not create migrations or deploy Supabase changes as part of ordinary code work unless the task explicitly asks for them.

## Repository map

- Routes and layouts: `src/app/[locale]` and `src/app/api`
- Client features and reusable UI: `src/features`, `src/components`, `src/shared/_components`
- Actions: `src/shared/lib/actions`
- Hooks: `src/shared/lib/hooks`
- Services: `src/shared/lib/supabase/services`
- Schemas and auth helpers: `src/shared/lib/schemas`, `src/shared/lib/auth`
- Query factories: `src/shared/lib/query/query-keys.ts`
- Database configuration and migrations: `supabase`

Use the `@/*` alias mapped to `src/*`, keep domain code in its existing directory, and use kebab-case for new files unless the surrounding directory has an established convention.

## Rule index

Read the applicable detailed rule before editing that area:

- [PROJECT.md](.claude/rules/PROJECT.md): project facts, Next.js guidance, and repository conventions
- [ARCHITECTURE.md](.claude/rules/ARCHITECTURE.md): layers, directory structure, and component boundaries
- [AUTH.md](.claude/rules/AUTH.md): sessions, tenant membership, roles, permissions, and subscriptions
- [DATA.md](.claude/rules/DATA.md): Zod validation, DTOs, cache behavior, and secrets
- [SECURITY.md](.claude/rules/SECURITY.md): tenant isolation, RLS, input, integration, and audit security
- [API-SECURITY.md](.claude/rules/API-SECURITY.md): developer API, Kashier webhook, and cron request flows
- [I18N.md](.claude/rules/I18N.md): locales, RTL, forms, and UI states
- [PREVIEW.md](.claude/rules/PREVIEW.md): tenant editor and iframe live-preview boundaries
- [WORKFLOWS.md](.claude/rules/WORKFLOWS.md): established end-to-end workflows
- [TESTING.md](.claude/rules/TESTING.md): typecheck, lint, build, Jest, and manual checks
- [CHECKLIST.md](.claude/rules/CHECKLIST.md): pre-implementation and review checklist

## Safe task workflow

1. Read this guide, any nearer `AGENTS.md`, and the relevant `.claude/rules` files.
2. Inspect the route/component, hook, action, service, schema, and query keys involved. Trace a neighboring implementation before adding an abstraction.
3. Preserve the application flow and validate authorization at the server boundary.
4. Update both locales and the affected narrow query keys for user-facing changes.
5. Run proportionate checks, then inspect `git diff` and `git status`.

## Verification commands

```bash
npx tsc --noEmit
npm run lint
npm test -- --runInBand
npm run build
```

Run the checks relevant to the change; build is expected for major changes or configuration/dependency changes. Do not claim a check passed unless it was run.

## Maintaining these rules

Update this file only for durable repository-wide architecture, security, performance, dependency, workflow, or domain conventions. Put focused guidance in `.claude/rules` instead of expanding this file into a changelog or duplicate reference manual. Keep links and paths verified against the current repository.
