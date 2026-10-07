import type { SupabaseClient } from "@supabase/supabase-js";
import type { Data } from "@puckeditor/core";

interface SystemPage {
    path: string;
    title: string;
    defaultContent: Data;
}

/**
 * Copy system pages structure to tenant_site_pages
 * Called during tenant provisioning
 */
export async function copySystemPagesToTenant(
    supabase: SupabaseClient,
    systemId: string,
    tenantId: string,
    createdBy: string,
): Promise<void> {
    // Get system pages structure
    const { data: system, error: systemError } = await supabase
        .from("systems")
        .select("pages_structure")
        .eq("id", systemId)
        .single();

    if (systemError) throw systemError;

    const pagesStructure = (system?.pages_structure as SystemPage[]) || [
        {
            path: "/",
            title: "Home",
            defaultContent: { content: [], root: {} },
        },
    ];

    // Check if pages already exist for this tenant (idempotency)
    const { data: existingPages, error: existingError } = await supabase
        .from("tenant_site_pages")
        .select("path")
        .eq("tenant_id", tenantId)
        .limit(1);

    if (existingError) throw existingError;

    // If pages already exist, skip copying
    if (existingPages && existingPages.length > 0) {
        console.log(`Pages already exist for tenant ${tenantId}, skipping copy`);
        return;
    }

    // Insert all pages with both draft and published content
    const pagesToInsert = pagesStructure.map((page) => ({
        tenant_id: tenantId,
        path: page.path,
        draft_content: page.defaultContent,
        published_content: page.defaultContent, // Auto-publish default content
        updated_by: createdBy,
    }));

    const { error: insertError } = await supabase
        .from("tenant_site_pages")
        .insert(pagesToInsert);

    if (insertError) throw insertError;

    console.log(`Copied ${pagesToInsert.length} pages from system ${systemId} to tenant ${tenantId}`);
}
