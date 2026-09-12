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
  published_at: string | null;
  updated_at: string;
};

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
  return value as TenantSitePage;
}

export async function getTenantSitePage(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<TenantSitePage | null> {
  const client = supabase as unknown as SitePageClient;
  const { data, error } = await client
    .from("tenant_site_pages")
    .select("id, tenant_id, draft_data, published_data, published_at, updated_at")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (error) throw error;
  return asPage(data);
}

export async function upsertTenantSitePage(
  supabase: SupabaseClient,
  params: { tenantId: string; userId?: string | null; data: TenantSiteDocument },
): Promise<TenantSitePage> {
  const client = supabase as unknown as SitePageClient;
  const { data, error } = await client
    .from("tenant_site_pages")
    .upsert(
      {
        tenant_id: params.tenantId,
        draft_data: params.data,
        published_data: params.data,
        published_at: new Date().toISOString(),
        updated_by: params.userId ?? null,
      },
      { onConflict: "tenant_id" },
    )
    .select("id, tenant_id, draft_data, published_data, published_at, updated_at")
    .single();

  if (error) throw error;
  const page = asPage(data);
  if (!page) throw new Error("Tenant site page response was invalid.");
  return page;
}

export async function saveTenantSiteDraft(
  supabase: SupabaseClient,
  params: { tenantId: string; userId?: string | null; data: TenantSiteDocument },
): Promise<TenantSitePage> {
  const client = supabase as unknown as SitePageClient;
  const { data, error } = await client
    .from("tenant_site_pages")
    .update({
      draft_data: params.data,
      updated_by: params.userId ?? null,
    })
    .eq("tenant_id", params.tenantId)
    .select("id, tenant_id, draft_data, published_data, published_at, updated_at")
    .maybeSingle();

  if (error) throw error;
  if (data) {
    const page = asPage(data);
    if (!page) throw new Error("Tenant site draft response was invalid.");
    return page;
  }

  const inserted = await client
    .from("tenant_site_pages")
    .insert({
      tenant_id: params.tenantId,
      draft_data: params.data,
      published_data: emptyTenantSiteDocument,
      updated_by: params.userId ?? null,
    })
    .select("id, tenant_id, draft_data, published_data, published_at, updated_at")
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
  params: { tenantId: string; userId?: string | null },
): Promise<TenantSitePage | null> {
  const client = supabase as unknown as SitePageClient;
  const current = await getTenantSitePage(supabase, params.tenantId);
  if (!current) return null;

  const { data, error } = await client
    .from("tenant_site_pages")
    .update({
      published_data: current.draft_data,
      published_at: new Date().toISOString(),
      updated_by: params.userId ?? null,
    })
    .eq("tenant_id", params.tenantId)
    .select("id, tenant_id, draft_data, published_data, published_at, updated_at")
    .single();

  if (error) throw error;
  const page = asPage(data);
  if (!page) throw new Error("Published tenant site response was invalid.");
  return page;
}
