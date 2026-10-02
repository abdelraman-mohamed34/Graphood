# Data & Validation Rules

## Type Safety

- Use generated `Database` type with all Supabase clients
- Never hand-edit `database.types.ts` (generated file)

## Input Validation

- Validate all action input with Zod schemas
- Use `safeParse` for expected user errors (form validation)
- Use `parse` for exceptions (programmer errors)
- Treat all Action input as untrusted

## Action Response Pattern

Actions return structured responses:

```typescript
// Success
{ success: true, data: T }

// Business failure (expected errors)
{ success: false, error: string, code?: string }
```

## Query Cache Strategy

- **Defaults:** `staleTime: 5m`, `gcTime: 30m`, no focus refetch, 1 retry
- Always use `queryKeys`/`mutationKeys` factories from `query-keys.ts`
- Invalidate the narrowest affected keys only
- Hooks translate results to localized `sonner` toasts

## Secret Management

- Keep API keys, webhook secrets, service-role keys server-only
- Never expose secrets in client bundles
- Use environment variables for all sensitive configuration
- Use parameterized queries to prevent injection
