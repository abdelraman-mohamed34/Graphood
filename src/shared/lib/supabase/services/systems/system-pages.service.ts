import type { SupabaseClient } from "@supabase/supabase-js";
import type { SystemPagesStructure } from "@/shared/lib/schemas/system-pages.schema";

/**
 * Get system pages structure
 */
export async function getSystemPagesStructure(
    supabase: SupabaseClient,
    systemId: string,
): Promise<SystemPagesStructure> {
    const { data, error } = await supabase
        .from("systems")
        .select("pages_structure")
        .eq("id", systemId)
        .single();

    if (error) throw error;

    return (data?.pages_structure as SystemPagesStructure) || [
        {
            path: "/",
            title: "Home",
            defaultContent: { content: [], root: {} },
        },
    ];
}

/**
 * Update system pages structure
 * Only system owner can update
 */
export async function updateSystemPagesStructure(
    supabase: SupabaseClient,
    systemId: string,
    pagesStructure: SystemPagesStructure,
): Promise<void> {
    const { error } = await supabase
        .from("systems")
        .update({
            pages_structure: pagesStructure,
            updated_at: new Date().toISOString(),
        })
        .eq("id", systemId);

    if (error) throw error;
}

/**
 * Verify system ownership
 */
export async function verifySystemOwnership(
    supabase: SupabaseClient,
    systemId: string,
    userId: string,
): Promise<boolean> {
    const { data, error } = await supabase
        .from("systems")
        .select("owner_id")
        .eq("id", systemId)
        .single();

    if (error || !data) return false;

    return data.owner_id === userId;
}
