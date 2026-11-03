import type { SupabaseClient } from "@supabase/supabase-js";
import type { Data } from "@puckeditor/core";

/**
 * Get draft content for a specific page
 */
export async function getTenantSiteDraft(
    supabase: SupabaseClient,
    tenantId: string,
    path: string = "/",
): Promise<Data | null> {
    const { data, error } = await supabase
        .from("tenant_site_pages")
        .select("draft_content")
        .eq("tenant_id", tenantId)
        .eq("path", path)
        .single();

    if (error) {
        if (error.code === "PGRST116") {
            // Page doesn't exist yet, return default structure
            return { content: [], root: {} } as Data;
        }
        throw error;
    }

    return data?.draft_content as Data;
}

/**
 * Save draft content for a specific page
 */
export async function updateTenantSiteDraft(
    supabase: SupabaseClient,
    tenantId: string,
    path: string,
    content: Data,
    updatedBy: string,
): Promise<void> {
    const { error } = await supabase
        .from("tenant_site_pages")
        .upsert(
            {
                tenant_id: tenantId,
                path,
                draft_content: content,
                updated_by: updatedBy,
            },
            { onConflict: "tenant_id,path" },
        );

    if (error) throw error;
}

/**
 * Publish a specific page: copy draft → published
 */
export async function publishTenantSitePage(
    supabase: SupabaseClient,
    tenantId: string,
    path: string,
    publishedBy: string,
): Promise<void> {
    const { data, error: readError } = await supabase
        .from("tenant_site_pages")
        .select("draft_content")
        .eq("tenant_id", tenantId)
        .eq("path", path)
        .single();

    if (readError) throw readError;

    const { error } = await supabase
        .from("tenant_site_pages")
        .update({
            published_content: data?.draft_content ?? { content: [], root: {} },
            published_at: new Date().toISOString(),
            published_by: publishedBy,
            updated_by: publishedBy,
        })
        .eq("tenant_id", tenantId)
        .eq("path", path);

    if (error) throw error;
}

/**
 * Get all pages for a tenant (for navigation/listing)
 */
export async function getTenantSitePages(
    supabase: SupabaseClient,
    tenantId: string,
): Promise<Array<{ path: string; published_at: string | null; updated_at: string }>> {
    const { data, error } = await supabase
        .from("tenant_site_pages")
        .select("path, published_at, updated_at")
        .eq("tenant_id", tenantId)
        .order("path", { ascending: true });

    if (error) throw error;

    return data || [];
}

/**
 * Get published content for a specific page (public)
 */
export async function getTenantSitePublishedPage(
    supabase: SupabaseClient,
    tenantSlug: string,
    path: string = "/",
): Promise<{ content: Data; publishedAt: string } | null> {
    const { data, error } = await supabase
        .from("tenant_site_pages")
        .select("tenant_id, tenants!inner(slug, status), published_content, published_at")
        .eq("tenants.slug", tenantSlug)
        .eq("tenants.status", "ACTIVE")
        .eq("path", path)
        .not("published_at", "is", null)
        .single();

    if (error) {
        if (error.code === "PGRST116") {
            return null;
        }
        throw error;
    }

    if (!data?.published_content || !data.published_at) return null;
    return {
        content: data.published_content as Data,
        publishedAt: data.published_at,
    };
}

/**
 * Get published content by tenant ID (for developer API)
 */
export async function getTenantSitePublishedById(
    supabase: SupabaseClient,
    tenantId: string,
    path: string = "/",
): Promise<Data | null> {
    const { data, error } = await supabase
        .from("tenant_site_pages")
        .select("published_content")
        .eq("tenant_id", tenantId)
        .eq("path", path)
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
