import type { SupabaseClient } from "@supabase/supabase-js";
import {
  emptyTenantSiteDocument,
  type TenantSiteDocument,
} from "@/shared/lib/tenant-site/types";

export type TenantSitePage = {
  id: string;
  tenant_id: string;
  draft_data: TenantSiteDocument;
  published_data: TenantSiteDocument;
  revision: number;
  published_at: string | null;
  published_by: string | null;
  updated_at: string;
};

export class StaleTenantSiteDraftError extends Error {
  readonly code = "STALE_REVISION" as const;

  constructor(
    readonly expectedRevision: number,
    readonly currentRevision: number,
  ) {
    super("The tenant site draft is stale. Refresh and try again.");
    this.name = "StaleTenantSiteDraftError";
  }
}

type SitePageDatabase = {
  public: {
    Tables: {
      tenant_site_pages: {
        Row: Record<string, unknown>;
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};

type SitePageClient = SupabaseClient<SitePageDatabase, "public", "public">;

function asPage(value: unknown): TenantSitePage | null {
  if (!value || typeof value !== "object") return null;
  const page = value as Partial<TenantSitePage>;
  if (
    typeof page.id !== "string" ||
    typeof page.tenant_id !== "string" ||
    typeof page.draft_data !== "object" ||
    typeof page.published_data !== "object"
  ) {
    return null;
  }

  return {
    ...page,
    revision: Number(page.revision ?? 0),
    published_at: page.published_at ?? null,
    published_by: page.published_by ?? null,
    updated_at: page.updated_at ?? new Date(0).toISOString(),
  } as TenantSitePage;
}

export async function getTenantSitePage(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<TenantSitePage | null> {
  const client = supabase as unknown as SitePageClient;
  const { data, error } = await client
    .from("tenant_site_pages")
    .select("id, tenant_id, draft_data, published_data, revision, published_at, published_by, updated_at")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (error) throw error;
  return asPage(data);
}

export async function saveTenantSiteDraft(
  supabase: SupabaseClient,
  params: {
    tenantId: string;
    userId?: string | null;
    data: TenantSiteDocument;
    expectedRevision: number;
  },
): Promise<TenantSitePage> {
  const client = supabase as unknown as SitePageClient;
  const current = await getTenantSitePage(supabase, params.tenantId);

  if (current) {
    if (params.expectedRevision < current.revision) {
      throw new StaleTenantSiteDraftError(params.expectedRevision, current.revision);
    }

    const { data, error } = await client
      .from("tenant_site_pages")
      .update({
        draft_data: params.data,
        revision: params.expectedRevision + 1,
        updated_by: params.userId ?? null,
      })
      .eq("tenant_id", params.tenantId)
      .eq("revision", params.expectedRevision)
      .select("id, tenant_id, draft_data, published_data, revision, published_at, published_by, updated_at")
      .maybeSingle();

    if (error) throw error;
    if (data) {
      const page = asPage(data);
      if (!page) throw new Error("Tenant site draft response was invalid.");
      return page;
    }

    const latest = await getTenantSitePage(supabase, params.tenantId);
    throw new StaleTenantSiteDraftError(
      params.expectedRevision,
      latest?.revision ?? current.revision,
    );
  }

  if (params.expectedRevision > 0) {
    throw new StaleTenantSiteDraftError(params.expectedRevision, 0);
  }

  const inserted = await client
    .from("tenant_site_pages")
    .insert({
      tenant_id: params.tenantId,
      draft_data: params.data,
      published_data: emptyTenantSiteDocument,
      revision: 1,
      updated_by: params.userId ?? null,
    })
    .select("id, tenant_id, draft_data, published_data, revision, published_at, published_by, updated_at")
    .single();

  if (inserted.error) {
    if (inserted.error.code === "23505") {
      return saveTenantSiteDraft(supabase, params);
    }
    throw inserted.error;
  }

  const page = asPage(inserted.data);
  if (!page) throw new Error("Tenant site draft response was invalid.");
  return page;
}

export async function publishTenantSiteDraft(
  supabase: SupabaseClient,
  params: { tenantId: string; userId?: string | null; expectedRevision?: number },
): Promise<TenantSitePage | null> {
  const client = supabase as unknown as SitePageClient;
  const current = await getTenantSitePage(supabase, params.tenantId);
  if (!current) return null;
  if (
    params.expectedRevision !== undefined &&
    params.expectedRevision !== current.revision
  ) {
    throw new StaleTenantSiteDraftError(params.expectedRevision, current.revision);
  }

  const { data, error } = await client
    .from("tenant_site_pages")
    .update({
      published_data: current.draft_data,
      published_at: new Date().toISOString(),
      published_by: params.userId ?? null,
      updated_by: params.userId ?? null,
    })
    .eq("tenant_id", params.tenantId)
    .eq("revision", current.revision)
    .select("id, tenant_id, draft_data, published_data, revision, published_at, published_by, updated_at")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    const latest = await getTenantSitePage(supabase, params.tenantId);
    throw new StaleTenantSiteDraftError(
      params.expectedRevision ?? current.revision,
      latest?.revision ?? current.revision,
    );
  }
  const page = asPage(data);
  if (!page) throw new Error("Published tenant site response was invalid.");
  return page;
}
