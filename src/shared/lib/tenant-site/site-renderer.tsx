import type { CSSProperties, ReactNode } from "react";
import { getRegisteredBlock } from "./block-registry";
import { defaultTenantSiteDocument } from "./config";
import type { TenantSiteDocument } from "./types";

/**
 * Renders a published tenant site document through `blockRegistry` — the same
 * definitions the Puck editor canvas and the save/publish validators use.
 * Whatever the tenant publishes from the editor is what visitors see here.
 *
 * Rendering rules:
 *   - `content` renders top-to-bottom in document order.
 *   - `root.props` may carry page-level presentation settings. Only
 *     `backgroundColor` is interpreted today (a hex color, same convention as
 *     the Hero block); anything else is ignored rather than trusted.
 *   - A component whose `type` is no longer in the registry (an old published
 *     document referencing a removed block) degrades to `null` for that item
 *     instead of crashing the whole storefront, and is logged server-side.
 *   - An invalid or empty document renders the default storefront document.
 *
 * Unknown/failed blocks MUST NOT throw: a published storefront serves
 * anonymous visitors, so a single bad row in the database should never turn
 * the tenant's site into a 500.
 */

const HEX_COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR_PATTERN.test(value.trim());
}

/** Renders one `content[i]` entry via the registry, or `null` if unknown. */
export function renderSiteComponent(component: {
  type: string;
  id?: string;
  props: Record<string, unknown>;
}): ReactNode {
  const block = getRegisteredBlock(component.type);
  if (!block) {
    console.warn("Published site references an unregistered block type", {
      type: component.type,
    });
    return null;
  }
  const props = { ...component.props, id: component.id ?? component.props?.id };
  return <block.Component key={component.id ?? undefined} {...props} />;
}

/** Renders the document body — all top-level content items in order. */
export function renderSiteDocument(document: TenantSiteDocument): ReactNode {
  const body = Array.isArray(document?.content) ? document.content : [];

  const rootProps =
    document?.root?.props && typeof document.root.props === "object"
      ? (document.root.props as Record<string, unknown>)
      : {};
  const style: CSSProperties = isHexColor(rootProps.backgroundColor)
    ? { backgroundColor: rootProps.backgroundColor.trim() }
    : {};

  return (
    <div style={style}>
      {body.map((component) => renderSiteComponent(component))}
    </div>
  );
}

/**
 * Server-side storefront entry point: takes whatever `published_data` came
 * back from the database (or the API fallback) and renders it, falling back
 * to the default document when it is empty or malformed. Callers are page
 * routes under a tenant host (`/tenants/[tenant]`).
 */
export function TenantSitePage({
  document,
}: {
  document: TenantSiteDocument | null | undefined;
}) {
  const site = document?.content?.length
    ? document
    : defaultTenantSiteDocument;
  return renderSiteDocument(site);
}
