# Multi-Tenant Security Enforcement

Ensures all database operations properly scope to tenant context and enforce security boundaries.

## Core Principle

**Every query must be scoped to the correct tenant_id.**

## Authentication Flow

1. **Verify User**: `requireUser(locale)` or `fetchUser`
2. **Verify Membership**: `requireMembership(tenantSlug)`
3. **Check Permission**: `hasPermission(membership, 'resource.action')`
4. **Execute with Scope**: Always filter by `tenant_id`

## Tenant Scoping Rules

### Actions Must
- ✅ Call `requireMembership(tenantSlug)` before tenant operations
- ✅ Pass verified `tenant_id` to services
- ✅ Never trust client-provided `tenant_id`
- ✅ Validate tenant ownership before mutations

### Services Must
- ✅ Always filter queries by `tenant_id` parameter
- ✅ Use parameterized queries (Supabase client handles this)
- ✅ Rely on RLS as defense-in-depth
- ✅ Validate identifiers server-side

### Common Violations

```typescript
// ❌ WRONG: No tenant scoping
export async function getTenantData(tenantId: string) {
  const { data } = await supabase
    .from('tenant_data')
    .select('*');
  return data;
}

// ✅ CORRECT: Proper tenant scoping
export async function getTenantData(tenantId: string) {
  const { data } = await supabase
    .from('tenant_data')
    .select('*')
    .eq('tenant_id', tenantId)
    .single();
  return data;
}
```

## Permission Matrix

### Role Hierarchy
1. `SUPER_ADMIN` - Platform-wide access
2. `SUPPORT_AGENT` - Support operations
3. `OWNER` - Full tenant control
4. `ADMIN` - Tenant administration
5. `STAFF` - Limited management
6. `MEMBER` - Basic access

See `rolePermissions` in codebase for detailed matrix.

## Subscription Checks

### Before Privileged Operations
- ✅ Call `requireSubscription(tenantId)`
- ✅ Call `checkTenantLimit(tenantId, limitType)`
- ✅ Verify subscription status for API access
- ✅ Check feature flags for premium features

## Security Checklist

### Action Layer
- [ ] `requireUser` called?
- [ ] `requireMembership` called for tenant operations?
- [ ] Permission checked with `hasPermission`?
- [ ] Tenant ID passed to service from membership, not client?

### Service Layer
- [ ] Query filtered by `tenant_id`?
- [ ] No direct tenant_id from function parameters without validation?
- [ ] RLS policies active on tables?
- [ ] Identifiers validated before use?

## Common Attack Vectors

### Tenant Hopping
```typescript
// ❌ VULNERABLE: Client controls tenant_id
export async function updateTenantAction(input: { tenantId: string, name: string }) {
  // Attacker can change ANY tenant by changing tenantId
  await updateTenantService(input.tenantId, input.name);
}

// ✅ SECURE: Tenant ID from verified membership
export async function updateTenantAction(input: { tenantSlug: string, name: string }) {
  const membership = await requireMembership(input.tenantSlug);
  await updateTenantService(membership.tenant_id, input.name);
}
```

### Missing Permission Checks
```typescript
// ❌ VULNERABLE: No permission check
export async function deleteTenantAction(tenantSlug: string) {
  const membership = await requireMembership(tenantSlug);
  await deleteTenantService(membership.tenant_id);
}

// ✅ SECURE: Permission validated
export async function deleteTenantAction(tenantSlug: string) {
  const membership = await requireMembership(tenantSlug);
  if (!hasPermission(membership, 'tenant.delete')) {
    return { success: false, error: 'Insufficient permissions' };
  }
  await deleteTenantService(membership.tenant_id);
}
```

## API Key Security

### Developer API Context
```typescript
// All /api/developer routes must use withDeveloperContext
export async function GET(request: Request) {
  return withDeveloperContext(request, async (context) => {
    // context.tenantId is verified from API key
    // context.subscription is validated
    const data = await service(context.tenantId);
    return Response.json(data);
  });
}
```

### Checklist for API Routes
- [ ] Bearer token validated?
- [ ] API key exists and active?
- [ ] Tenant scope loaded from API key?
- [ ] Subscription status checked?
- [ ] API entitlement verified?
- [ ] All queries scoped to context.tenantId?
