# Safe Task Checklist

Before implementing any feature or fix, follow the relevant parts of this checklist:

## 1. Research

- [ ] Read `AGENTS.md` and the relevant `.claude/rules` files.
- [ ] Read a relevant Next.js guide under `node_modules/next/dist/docs/` when changing Next-specific code.
- [ ] Inspect the target route/component, hook, action, service, schema, and query keys.
- [ ] Trace an existing neighboring workflow before introducing an abstraction.

## 2. Implementation

- [ ] Preserve `Client → Hook → Action → Service → Supabase`.
- [ ] Validate all Action input at the server boundary with Zod.
- [ ] Check authentication, membership, permissions, subscription limits, and explicit `tenant_id` scope.
- [ ] Use parameterized queries and generated database types.
- [ ] Keep secrets and service-role operations server-only.
- [ ] Use canonical query keys and invalidate the narrowest affected keys.

## 3. User-facing changes

- [ ] Update `src/i18n/messages/en.json`.
- [ ] Update `src/i18n/messages/ar.json`.
- [ ] Use logical RTL-safe layout properties.
- [ ] Cover loading, empty, unauthorized, error, and success states.
- [ ] Preserve keyboard navigation and localized `sonner` feedback.

## 4. Verification

- [ ] Run `npx tsc --noEmit`.
- [ ] Run `npm run lint`.
- [ ] Run relevant Jest tests (`npm test -- --runInBand`).
- [ ] Run `npm run build` for major/configuration/dependency changes.
- [ ] Run targeted manual checks when the change affects webhooks, APIs, billing, or previews.

## 5. Review

- [ ] Review `git diff` and `git status`.
- [ ] Check for secrets, accidental broad query invalidation, missing authorization, and stale documentation paths.
- [ ] Do not run migrations or deploy Supabase changes unless explicitly requested.
