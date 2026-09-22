import type { Json } from "@/shared/types/database.types";

export type TenantSiteProps = Record<string, Json>;

export type TenantSiteDocument = {
  version: 1;
  root: {
    props?: TenantSiteProps;
  };
  content: Array<{
    type: string;
    props: TenantSiteProps;
    id?: string;
  }>;
  zones?: Record<string, Array<Record<string, Json>>>;
};

export const emptyTenantSiteDocument: TenantSiteDocument = {
  version: 1,
  root: { props: {} },
  content: [],
  zones: {},
};

export function isTenantSiteDocument(value: unknown): value is TenantSiteDocument {
  if (!value || typeof value !== "object") return false;

  const document = value as Partial<TenantSiteDocument>;
  return !!document.root && typeof document.root === "object" && Array.isArray(document.content);
}

export function normalizeTenantSiteDocument(document: TenantSiteDocument): TenantSiteDocument {
  const usedIds = new Set<string>();

  return {
    ...document,
    zones: document.zones ?? {},
    content: document.content.map((item, index) => {
      const propsId =
        typeof item.props?.id === "string" ? item.props.id.trim() : undefined;
      const baseId = propsId || item.id?.trim() || `${item.type.toLowerCase()}-${index}`;
      let id = baseId;
      let suffix = 1;

      while (usedIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }

      usedIds.add(id);
      return {
        ...item,
        id,
        props: {
          ...item.props,
          id,
        },
      };
    }),
  };
}
