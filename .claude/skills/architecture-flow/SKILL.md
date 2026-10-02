# Architecture Flow Enforcement

Ensures all code changes follow the non-negotiable Graphood architecture pattern.

## Rule

**Every mutation must follow this flow:**

```
Client → Hook → Action → Service → Supabase
```

## Validation Checklist

### Client Components
- ✅ Call hooks from `src/shared/lib/hooks`
- ✅ Display localized toasts for feedback
- ✅ Use `"use client"` directive only when needed
- ❌ Never call actions directly
- ❌ Never call services directly
- ❌ Never import Supabase clients

### Hooks
- ✅ Use TanStack Query (`useQuery`, `useMutation`)
- ✅ Use canonical keys from `query-keys.ts`
- ✅ Call actions for mutations
- ✅ Invalidate narrowest affected keys
- ✅ Translate results to localized toasts
- ⚠️ Read exceptions: `useUser`, `useSystems` may call services directly

### Actions
- ✅ Validate input with Zod schemas (safeParse/parse)
- ✅ Check auth with `requireUser(locale)`
- ✅ Check permissions with `requireMembership` + `hasPermission`
- ✅ Call services for database operations
- ✅ Return structured response: `{ success: boolean, data?, error? }`
- ❌ Never access database directly

### Services
- ✅ Located in `src/shared/lib/supabase/services`
- ✅ Use appropriate Supabase client (browser/server/admin)
- ✅ Shape DTOs for client consumption
- ✅ Handle queries with proper error handling
- ✅ Always filter by `tenant_id` in multi-tenant contexts

## Example Violation

```typescript
// ❌ WRONG: Client calling action directly
export default function MyComponent() {
  const handleSubmit = async () => {
    await updateTenantAction({ name: 'New Name' });
  };
}

// ✅ CORRECT: Client → Hook → Action
export default function MyComponent() {
  const { mutate: updateTenant } = useTenantUpdate();
  
  const handleSubmit = () => {
    updateTenant({ name: 'New Name' });
  };
}
```

## When to Flag

- Client imports from `actions` directory
- Client imports from `services` directory
- Client imports Supabase clients
- Actions calling other actions directly
- Services with business logic (belongs in actions)
- Missing Zod validation in actions
- Missing auth checks in actions
