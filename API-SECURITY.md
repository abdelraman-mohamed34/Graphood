# API & Integration Security Rules

## Developer API (`/api/developer`)

### Request Flow

1. Extract Bearer token from `Authorization` header
2. Call `withDeveloperContext` middleware
3. Verify API key exists and is active
4. Load tenant scope from API key
5. Check tenant subscription status
6. Check API entitlement for the requested operation
7. Execute scoped service with tenant context
8. Return JSON response

### Security Checklist

- ✅ Bearer token authentication required
- ✅ API key verification (exists, active, not revoked)
- ✅ Tenant scope enforcement
- ✅ Subscription validation
- ✅ Rate limiting per API key
- ✅ Audit logging for API calls

## Kashier Webhook (`/api/webhooks/kashier`)

### Request Flow

1. Validate webhook signature using shared secret
2. Use service-role client (elevated privileges)
3. Record event with idempotency key
4. Check for duplicate processing (idempotency)
5. Validate amount and currency match order
6. Call atomic SQL RPC for state changes
7. Return 200 OK (or appropriate error)

### Security Checklist

- ✅ Signature validation (HMAC)
- ✅ Idempotency enforcement (prevent double-processing)
- ✅ Amount/currency validation
- ✅ Row-level locking for atomic updates
- ✅ Service-role client usage (controlled)
- ✅ Audit trail for all webhook events

## Cron Jobs (`/api/cron`)

### Security

- Protected by `Authorization: Bearer ${CRON_SECRET}`
- Uses admin client for elevated operations
- Validates secret before any processing

### Best Practices

- Keep cron operations idempotent
- Log all cron executions
- Handle partial failures gracefully
- Use database transactions for multi-step operations

## General API Security

- Verify webhook signatures before processing
- Enforce idempotency on all external integrations
- Use row locks for critical state transitions
- Never expose service-role keys to clients
- Validate all external input at the boundary
