# Query Cache Management

Ensures proper TanStack Query cache invalidation and key management for Graphood.

## Core Principles

1. **Always use canonical keys** from `query-keys.ts`
2. **Invalidate the narrowest affected keys**
3. **Never invalidate broad keys unnecessarily**

## Query Defaults

```typescript
{
  staleTime: 5 * 60 * 1000,  // 5 minutes
  gcTime: 30 * 60 * 1000,     // 30 minutes
  refetchOnWindowFocus: false,
  retry: 1
}
```

## Query Key Structure

### Factory Pattern

```typescript
// query-keys.ts
export const queryKeys = {
  tenants: {
    all: ['tenants'] as const,
    bySlug: (slug: string) => ['tenants', slug] as const,
    members: (slug: string) => ['tenants', slug, 'members'] as const,
  },
  systems: {
    all: ['systems'] as const,
    byId: (id: string) => ['systems', id] as const,
    byTenant: (tenantId: string) => ['systems', 'tenant', tenantId] as const,
  },
};
```

## Invalidation Rules

### After Mutations

```typescript
// ❌ WRONG: Invalidating too broadly
queryClient.invalidateQueries({ queryKey: ['tenants'] });

// ✅ CORRECT: Narrowest affected keys
queryClient.invalidateQueries({ 
  queryKey: queryKeys.tenants.bySlug(tenantSlug) 
});
```

### Cascading Invalidations

When a mutation affects multiple related entities:

```typescript
// Example: Creating a system affects both systems list and tenant
await queryClient.invalidateQueries({ 
  queryKey: queryKeys.systems.byTenant(tenantId) 
});
await queryClient.invalidateQueries({ 
  queryKey: queryKeys.tenants.bySlug(tenantSlug) 
});
```

## Hook Pattern

### Mutation Hook Template

```typescript
export function useTenantUpdate() {
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation({
    mutationKey: mutationKeys.tenants.update,
    mutationFn: (input: UpdateTenantInput) => updateTenantAction(input),
    onSuccess: (result, variables) => {
      if (result.success) {
        // Invalidate narrowest key
        queryClient.invalidateQueries({
          queryKey: queryKeys.tenants.bySlug(variables.slug),
        });
        
        // Show success toast
        toast.success(t('tenant.updateSuccess'));
      } else {
        // Show error toast
        toast.error(result.error || t('tenant.updateError'));
      }
    },
    onError: (error) => {
      toast.error(t('errors.generic'));
    },
  });
}
```

## Optimistic Updates

### When to Use

- Immediate UI feedback needed
- Operation is likely to succeed
- Easy to rollback on failure

### Pattern

```typescript
export function useTenantNameUpdate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateTenantNameAction,
    onMutate: async (variables) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({
        queryKey: queryKeys.tenants.bySlug(variables.slug),
      });

      // Snapshot previous value
      const previous = queryClient.getQueryData(
        queryKeys.tenants.bySlug(variables.slug)
      );

      // Optimistically update
      queryClient.setQueryData(
        queryKeys.tenants.bySlug(variables.slug),
        (old: any) => ({ ...old, name: variables.name })
      );

      return { previous };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previous) {
        queryClient.setQueryData(
          queryKeys.tenants.bySlug(variables.slug),
          context.previous
        );
      }
    },
    onSettled: (data, error, variables) => {
      // Refetch to sync with server
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenants.bySlug(variables.slug),
      });
    },
  });
}
```

## Prefetching

### Server Components

```typescript
// Layout or page component
export default async function TenantDashboardLayout({
  params,
}: {
  params: { tenant_slug: string };
}) {
  const queryClient = getQueryClient();

  // Prefetch tenant data
  await queryClient.prefetchQuery({
    queryKey: queryKeys.tenants.bySlug(params.tenant_slug),
    queryFn: () => getTenantBySlugService(params.tenant_slug),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      {children}
    </HydrationBoundary>
  );
}
```

## Common Mistakes

### 1. Broad Invalidation

```typescript
// ❌ Invalidates ALL queries
queryClient.invalidateQueries();

// ❌ Invalidates ALL tenant queries
queryClient.invalidateQueries({ queryKey: ['tenants'] });

// ✅ Invalidates only affected tenant
queryClient.invalidateQueries({ 
  queryKey: queryKeys.tenants.bySlug(slug) 
});
```

### 2. String Keys Instead of Factory

```typescript
// ❌ Manual string keys
useQuery({ queryKey: ['tenants', slug] });

// ✅ Factory keys
useQuery({ queryKey: queryKeys.tenants.bySlug(slug) });
```

### 3. Missing Invalidation

```typescript
// ❌ Mutation succeeds but cache is stale
useMutation({
  mutationFn: updateTenantAction,
  onSuccess: () => {
    toast.success('Updated!');
    // Missing invalidation!
  },
});

// ✅ Cache invalidated after mutation
useMutation({
  mutationFn: updateTenantAction,
  onSuccess: (result, variables) => {
    if (result.success) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenants.bySlug(variables.slug),
      });
      toast.success(t('tenant.updateSuccess'));
    }
  },
});
```

### 4. Forgetting Toast Translation

```typescript
// ❌ Hardcoded English
toast.success('Changes saved successfully');

// ✅ Localized
toast.success(t('common.saveSuccess'));
```

## Checklist

When creating a new mutation hook:

- [ ] Uses canonical mutation key from `mutationKeys`
- [ ] Uses canonical query keys from `queryKeys` for invalidation
- [ ] Invalidates narrowest affected keys only
- [ ] Shows localized success toast
- [ ] Shows localized error toast
- [ ] Handles both success and error cases
- [ ] Returns structured response from action
