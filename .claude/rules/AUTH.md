# Authentication & Authorization Rules

## Session Management

- `src/proxy.ts`: Locale routing, session refresh, redirects, developer API CORS

## Server Boundaries

- Use `requireUser(locale)` for authenticated actions
- Use `fetchUser` for nullable auth contexts
- Always validate identifiers server-side

## Tenant Access Control

1. Call `requireMembership(tenantSlug)` to verify membership
2. Use `hasPermission` or `usePermission` to check specific permissions
3. Enforce explicit `tenant_id` scopes in all multi-tenant contexts

## Role Hierarchy

- `SUPER_ADMIN`: Platform-wide access
- `SUPPORT_AGENT`: Support operations
- `OWNER`: Tenant ownership
- `ADMIN`: Tenant administration
- `STAFF`: Limited tenant management
- `MEMBER`: Basic tenant access

See `rolePermissions` for detailed permission matrix.

## Subscription Checks

- Use `requireSubscription` for feature gating
- Use `checkTenantLimit` for quota enforcement
- Always verify subscription status before privileged operations

## Row-Level Security (RLS)

- RLS enforces row-level ownership in Supabase
- Always validate identifiers at the server boundary
- Trust RLS for data isolation, but validate business logic separately
