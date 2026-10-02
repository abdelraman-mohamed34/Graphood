# Site Editor PostMessage Security

Ensures secure communication between dashboard editor and storefront iframe.

## Architecture

```
Dashboard Editor (Puck)
  ↓ postMessage({ type: "PUCK_PREVIEW_UPDATE", data })
Storefront Iframe
  ↓ normalizeTenantSiteDocument(data)
Preview Render (no DB write)
```

## Security Rules

### 1. Origin Validation (CRITICAL)

**Always validate `event.origin` before processing any postMessage.**

```typescript
// Development
const ALLOWED_ORIGINS_DEV = [
  'http://localhost:3000',
  'http://localhost:3001',
  /^http:\/\/localhost:\d+$/,
];

// Production
const ALLOWED_ORIGINS_PROD = [
  /^https:\/\/[a-z0-9-]+\.graphood\.com$/,
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/,
];

// Validation function
function isAllowedOrigin(origin: string): boolean {
  const patterns = process.env.NODE_ENV === 'production' 
    ? ALLOWED_ORIGINS_PROD 
    : ALLOWED_ORIGINS_DEV;

  return patterns.some(pattern => {
    if (pattern instanceof RegExp) {
      return pattern.test(origin);
    }
    return origin === pattern;
  });
}

// Usage in iframe
window.addEventListener('message', (event) => {
  if (!isAllowedOrigin(event.origin)) {
    console.warn('Rejected postMessage from unauthorized origin:', event.origin);
    return;
  }
  
  // Process message
});
```

### 2. Message Type Validation

```typescript
// ❌ WRONG: No type checking
window.addEventListener('message', (event) => {
  const data = event.data;
  renderPreview(data); // Dangerous!
});

// ✅ CORRECT: Strict type validation
window.addEventListener('message', (event) => {
  if (!isAllowedOrigin(event.origin)) return;
  
  if (event.data?.type !== 'PUCK_PREVIEW_UPDATE') {
    console.warn('Unknown message type:', event.data?.type);
    return;
  }
  
  const data = event.data.data;
  renderPreview(data);
});
```

### 3. Data Sanitization

**Always sanitize incoming data with `normalizeTenantSiteDocument`.**

```typescript
import { normalizeTenantSiteDocument } from '@/shared/lib/site-contract/document';

window.addEventListener('message', (event) => {
  if (!isAllowedOrigin(event.origin)) return;
  if (event.data?.type !== 'PUCK_PREVIEW_UPDATE') return;
  
  // Sanitize before using
  const sanitizedData = normalizeTenantSiteDocument(event.data.data);
  
  renderPreview(sanitizedData);
});
```

### 4. Source Verification

```typescript
// Verify the message came from expected iframe
window.addEventListener('message', (event) => {
  if (!isAllowedOrigin(event.origin)) return;
  
  // Verify source is the iframe
  const iframe = document.getElementById('preview-iframe') as HTMLIFrameElement;
  if (event.source !== iframe?.contentWindow) {
    console.warn('Message from unexpected source');
    return;
  }
  
  // Process message
});
```

## Dashboard Editor (Sender)

### Sending Updates

```typescript
import { Puck } from '@measured/puck';

export function SiteEditor({ tenantSlug }: { tenantSlug: string }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  
  const handleChange = (data: Data) => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow) return;
    
    // Send to iframe
    iframe.contentWindow.postMessage(
      {
        type: 'PUCK_PREVIEW_UPDATE',
        data,
      },
      getTargetOrigin(tenantSlug) // Specific origin, not '*'
    );
  };

  return (
    <>
      <Puck 
        data={initialData}
        onChange={handleChange}
      />
      <iframe 
        ref={iframeRef}
        src={getPreviewUrl(tenantSlug)}
      />
    </>
  );
}

// ❌ WRONG: Using wildcard origin
iframe.contentWindow.postMessage(message, '*');

// ✅ CORRECT: Specific origin
function getTargetOrigin(tenantSlug: string): string {
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:3000';
  }
  return `https://${tenantSlug}.graphood.com`;
}
```

## Storefront Iframe (Receiver)

### Listening for Updates

```typescript
'use client';

import { useEffect, useState } from 'react';
import { normalizeTenantSiteDocument } from '@/shared/lib/site-contract/document';
import type { TenantSiteDocument } from '@/shared/lib/site-contract/schema';

export function PreviewRenderer({ initialData }: { initialData: TenantSiteDocument }) {
  const [data, setData] = useState(initialData);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      // 1. Validate origin
      if (!isAllowedOrigin(event.origin)) {
        console.warn('Rejected message from:', event.origin);
        return;
      }

      // 2. Validate message type
      if (event.data?.type !== 'PUCK_PREVIEW_UPDATE') {
        return;
      }

      // 3. Sanitize data
      const sanitized = normalizeTenantSiteDocument(event.data.data);

      // 4. Update preview (client-side only, no DB write)
      setData(sanitized);
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  return <SiteRenderer data={data} />;
}
```

## Publish Flow

**Preview updates do NOT write to database.**

Only the explicit publish action writes to DB:

```typescript
// In dashboard editor
export async function handlePublish() {
  const result = await publishTenantSiteAction({
    tenantSlug,
    siteData: currentData, // From Puck state
  });

  if (result.success) {
    toast.success(t('site.publishSuccess'));
  }
}
```

## Security Checklist

### Dashboard Editor
- [ ] postMessage uses specific origin, not `'*'`
- [ ] Target origin based on environment (dev/prod)
- [ ] Target origin matches tenant context
- [ ] No sensitive data in messages

### Storefront Iframe
- [ ] Origin validation implemented
- [ ] Origin whitelist covers all valid scenarios
- [ ] Message type validation implemented
- [ ] Data sanitized with `normalizeTenantSiteDocument`
- [ ] Source verification implemented
- [ ] No database writes during preview
- [ ] Console warnings for rejected messages

## Common Vulnerabilities

### 1. Wildcard Origin

```typescript
// ❌ CRITICAL VULNERABILITY: Any site can send messages
iframe.contentWindow.postMessage(data, '*');

// ✅ SECURE: Specific origin
iframe.contentWindow.postMessage(data, 'https://tenant.graphood.com');
```

### 2. Missing Origin Check

```typescript
// ❌ VULNERABLE: No origin validation
window.addEventListener('message', (event) => {
  renderPreview(event.data);
});

// ✅ SECURE: Origin validated
window.addEventListener('message', (event) => {
  if (!isAllowedOrigin(event.origin)) return;
  renderPreview(event.data);
});
```

### 3. No Data Sanitization

```typescript
// ❌ VULNERABLE: Using raw data
const data = event.data.data;
renderPreview(data);

// ✅ SECURE: Sanitized data
const data = normalizeTenantSiteDocument(event.data.data);
renderPreview(data);
```

### 4. Executing Code from Messages

```typescript
// ❌ CRITICAL: Never execute code from messages
window.addEventListener('message', (event) => {
  eval(event.data.code); // NEVER DO THIS
});

// ✅ Only process data structures
window.addEventListener('message', (event) => {
  if (typeof event.data !== 'object') return;
  // Process safe data only
});
```

## Testing

1. **Test allowed origins**: Verify messages from valid origins work
2. **Test blocked origins**: Verify messages from invalid origins are rejected
3. **Test message types**: Verify unknown types are ignored
4. **Test sanitization**: Verify malformed data is normalized
5. **Test preview**: Verify preview updates without DB writes
6. **Test publish**: Verify only publish writes to DB
