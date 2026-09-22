/** Versioned document contract shared by the editor and remote storefront. */
export const SITE_DOCUMENT_VERSION = 1 as const;

export type SiteComponentType = "Hero" | "TextSection" | "FeatureGrid";

export type HeroProps = {
  title: string;
  subtitle?: string;
  backgroundColor?: string;
};

export type TextSectionProps = {
  heading?: string;
  body: string;
};

export type FeatureGridItem = {
  title: string;
  description?: string;
};

export type FeatureGridProps = {
  heading?: string;
  items: FeatureGridItem[];
};

export type ComponentPropsMap = {
  Hero: HeroProps;
  TextSection: TextSectionProps;
  FeatureGrid: FeatureGridProps;
};

export type ComponentRegistryEntry<T extends SiteComponentType = SiteComponentType> = {
  type: T;
  props: ComponentPropsMap[T];
};

export type SiteComponent = {
  [T in SiteComponentType]: ComponentRegistryEntry<T> & { id: string };
}[SiteComponentType];

export type SiteRoot = {
  props?: Record<string, unknown>;
};

export type SiteZone = SiteComponent[];

export interface SiteDocumentV1 {
  version: typeof SITE_DOCUMENT_VERSION;
  root: SiteRoot;
  content: SiteComponent[];
  zones: Record<string, SiteZone>;
}
