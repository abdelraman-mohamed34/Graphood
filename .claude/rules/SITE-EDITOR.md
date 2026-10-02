# Live Site Editor Architecture

## Two-Pane Preview Flow

### 1. Dashboard Editor (Sender)

- Hosts `<Puck />` component
- Sends `postMessage({ type: "PUCK_PREVIEW_UPDATE", data })` to storefront iframe
- Fires on every `onChange` event
- **No database write** during preview

### 2. Storefront Iframe (Receiver)

- Listens for `PUCK_PREVIEW_UPDATE` messages
- Sanitizes incoming data with `normalizeTenantSiteDocument`
- Re-renders preview locally (client-side only)
- **No database write** during preview

### 3. Publish Flow

- User clicks Publish button
- Calls `publishTenantSiteAction`
- Saves sanitized data to `tenants.site_data`
- Atomic database update

## Security: Origin Validation

### Development

- Allow `localhost` with any port
- Validate `event.origin` matches `http://localhost:*`

### Production

- Allow `*.graphood.com` domains
- Allow `*.vercel.app` domains
- Strictly validate `event.origin` against these patterns
- Verify `event.source` matches expected iframe

### Implementation

```typescript
// Always validate before processing
if (!isAllowedOrigin(event.origin)) {
  console.warn('Rejected postMessage from unauthorized origin:', event.origin);
  return;
}
```

## Data Sanitization

- Always run `normalizeTenantSiteDocument` before rendering
- Never trust raw postMessage data
- Validate schema structure before applying updates
