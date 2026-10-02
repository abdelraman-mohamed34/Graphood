# Security Essentials

## Multi-Tenancy Security

### Tenant Scope Enforcement

- Always filter queries by `tenant_id`
- Never trust client-provided `tenant_id`
- Use `requireMembership` to verify tenant access
- Validate tenant ownership before mutations

### RLS (Row-Level Security)

- RLS enforces data isolation in Supabase
- Always validate business logic separately
- RLS is defense-in-depth, not the only security layer

## Input Validation

### Server Actions

- Validate all input with Zod schemas
- Use `safeParse` for user input (expected errors)
- Use `parse` for internal calls (exceptions)
- Treat all client input as untrusted

### SQL Injection Prevention

- Use parameterized queries exclusively
- Never concatenate user input into queries
- Let Supabase client handle escaping

## Authentication

### Session Security

- Use `requireUser` at server boundaries
- Refresh sessions in proxy middleware
- Validate session on every authenticated request

### Permission Checks

- Check permissions after membership verification
- Use `hasPermission` for server checks
- Use `usePermission` for client UI conditionals
- Never trust client-side permission checks

## External Integrations

### Webhook Security

- Validate signatures before processing
- Use timing-safe comparison for secrets
- Enforce idempotency with unique keys
- Log all webhook events for audit

### API Security

- Verify API keys on every request
- Rate limit per API key
- Check subscription status
- Audit all API calls

## Secret Management

### Server-Only Secrets

- API keys
- Webhook secrets
- Service-role keys
- Cron secrets
- Payment gateway credentials

### Environment Variables

- Never commit `.env` files
- Use `.env.local` for development
- Verify secrets are not in client bundles
- Rotate secrets periodically

## PostMessage Security

### Origin Validation

- Whitelist allowed origins explicitly
- Development: `http://localhost:*`
- Production: `*.graphood.com`, `*.vercel.app`
- Reject all other origins

### Message Validation

- Validate message type
- Sanitize message data
- Verify message source
- Never execute arbitrary code from messages

## Data Sanitization

### User Content

- Sanitize HTML in rich text editors
- Validate URLs before redirects
- Strip dangerous attributes from user-generated content

### Site Editor

- Use `normalizeTenantSiteDocument` before rendering
- Validate schema structure
- Never trust raw postMessage data

## Audit Trail

### Log Critical Events

- Authentication attempts
- Permission changes
- Payment processing
- API key usage
- Webhook events
- Subscription changes

### Monitoring

- Track failed authentication attempts
- Alert on unusual API usage
- Monitor webhook failures
- Track rate limit violations
