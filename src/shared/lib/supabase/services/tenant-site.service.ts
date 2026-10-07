import type { SupabaseClient } from "@supabase/supabase-js";
import type { Data } from "@puckeditor/core";

// Get draft content for editor
export async function getTenantSiteDraft(
    supabase: SupabaseClient,
    tenantId: string,
): Promise<Data | null> {
    const { data, error } = await supabase
        .from("tenant_sites")
        .select("draft_content")
        .eq("tenant_id", tenantId)
        .single();

    if (error) {
        if (error.code === "PGRST116") {
            return null;
        }
        throw error;
    }

    return data?.draft_content as Data;
}

// Save draft content
export async function updateTenantSiteDraft(
    supabase: SupabaseClient,
    tenantId: string,
    content: Data,
    updatedBy: string,
): Promise<void> {
    const { error } = await supabase
        .from("tenant_sites")
        .upsert(
            {
                tenant_id: tenantId,
                draft_content: content,
                updated_by: updatedBy,
            },
            { onConflict: "tenant_id" },
        );

    if (error) throw error;
}

// Publish: copy draft → published
// Pre-MVP: fetch draft then update directly (no RPC dependency)
export async function publishTenantSite(
    supabase: SupabaseClient,
    tenantId: string,
    publishedBy: string,
): Promise<void> {
    const { data, error: readError } = await supabase
        .from("tenant_sites")
        .select("draft_content")
        .eq("tenant_id", tenantId)
        .single();

    if (readError) throw readError;

    const { error } = await supabase
        .from("tenant_sites")
        .upsert(
            {
                tenant_id: tenantId,
                published_content: data?.draft_content ?? { content: [], root: {} },
                published_at: new Date().toISOString(),
                published_by: publishedBy,
                updated_by: publishedBy,
            },
            { onConflict: "tenant_id" },
        );

    if (error) throw error;
}

// Get published content by tenant ID (for developer API)
export async function getTenantSitePublishedById(
    supabase: SupabaseClient,
    tenantId: string,
): Promise<Data | null> {
    const { data, error } = await supabase
        .from("tenant_sites")
        .select("published_content")
        .eq("tenant_id", tenantId)
        .not("published_at", "is", null)
        .single();

    if (error) {
        if (error.code === "PGRST116") {
            return null;
        }
        throw error;
    }

    return data?.published_content as Data;
}

// Get published content for public store
export async function getTenantSitePublished(
    supabase: SupabaseClient,
    tenantSlug: string,
): Promise<Data | null> {
    const { data, error } = await supabase
        .from("tenant_sites")
        .select("tenant_id, tenants!inner(slug), published_content, published_at")
        .eq("tenants.slug", tenantSlug)
        .not("published_at", "is", null)
        .single();

    if (error) {
        if (error.code === "PGRST116") {
            return null;
        }
        throw error;
    }

    return data?.published_content as Data;
}
