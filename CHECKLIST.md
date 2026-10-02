# Safe Task Checklist

Before implementing any feature or fix, follow this checklist:

## 1. Research Phase

- [ ] Read relevant sections of specialized docs (ARCHITECTURE.md, AUTH.md, etc.)
- [ ] Inspect target route/hook/action/service files
- [ ] Check schema definitions in `src/shared/lib/schemas`
- [ ] Review query keys in `query-keys.ts`

## 2. Understanding Phase

- [ ] Trace existing neighboring workflows
- [ ] Understand current patterns before abstracting
- [ ] Identify which layer each change belongs to (Client/Hook/Action/Service)

## 3. Implementation Phase

- [ ] Preserve `Client → Hook → Action → Service → Supabase` flow
- [ ] Validate inputs at server boundary with Zod
- [ ] Check auth/permissions in actions
- [ ] Use parameterized queries in services
- [ ] Use canonical query keys for cache operations

## 4. i18n Phase

- [ ] Update `src/i18n/messages/en.json`
- [ ] Update `src/i18n/messages/ar.json`
- [ ] Test RTL layout (if UI changes)
- [ ] Localize all user-facing strings

## 5. Cache Management Phase

- [ ] Identify affected query keys
- [ ] Invalidate narrowest keys only
- [ ] Verify cache updates trigger re-renders
- [ ] Test optimistic updates (if applicable)

## 6. Verification Phase

- [ ] Run `npx tsc --noEmit`
- [ ] Run `npm run lint`
- [ ] Run `npm run build` (for major changes)
- [ ] Test manually in both locales
- [ ] Test all UI states (loading, empty, error, success)

## 7. Review Phase

- [ ] Run `git diff` to review changes
- [ ] Run `git status` to check for untracked files
- [ ] Verify no sensitive data in commits
- [ ] Check that changes align with architecture rules

## Common Mistakes to Avoid

- ❌ Bypassing actions for mutations
- ❌ Direct Supabase calls from client components
- ❌ Hand-editing `database.types.ts`
- ❌ Hardcoding strings instead of using i18n
- ❌ Invalidating broad query keys
- ❌ Missing auth/permission checks
- ❌ Forgetting RTL layout considerations
- ❌ Not validating input with Zod
- ❌ Exposing secrets in client code
- ❌ Skipping type checking before commit
