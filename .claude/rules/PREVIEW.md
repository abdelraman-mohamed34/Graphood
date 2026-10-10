# Tenant Editor Live Preview Rules

The tenant editor has two separate flows:

```text
[Puck onChange] -- postMessage: PUCK_PREVIEW_UPDATE --> [system-owned iframe]
[Puck onPublish] -- publishSiteAction --> [tenant_site_pages in Supabase]
```

## Dashboard editor

- The editor is hosted by the tenant dashboard route and sends the serializable Puck document with `postMessage` on every `onChange`.
- The target origin must come from the trusted `previewUrl` returned by the authorized editor-config action. Pass that exact origin to `postMessage`; never use `*`.
- `onPublish` saves the current draft through `updateSiteDraftAction`, then calls `publishSiteAction`. Publishing copies the draft into `published_content` through the tenant site service.
- Preview updates are ephemeral editor state. They must not write to Supabase until the user explicitly publishes.

## Storefront receiver

- The system-owned preview iframe is responsible for receiving and rendering the preview document.
- Accept a `PUCK_PREVIEW_UPDATE` message only when `event.origin` matches the exact trusted preview origin and `event.source` is the expected iframe/window. Validate and sanitize the document before rendering.
- In local development, use the configured local system origin. In deployed environments, use the configured deployed system origin; do not broaden the allowlist to arbitrary origins.

## Tenant and data boundaries

- The editor config action requires an authenticated user and tenant membership. Mutating actions require `tenant.manage` and resolve the tenant ID server-side.
- Services must scope site-page queries by `tenant_id` and path. Keep the browser unaware of service-role credentials and private storage paths.
- Unknown or malformed Puck content should be filtered or rejected at the existing validation boundary and must not crash the storefront renderer.
