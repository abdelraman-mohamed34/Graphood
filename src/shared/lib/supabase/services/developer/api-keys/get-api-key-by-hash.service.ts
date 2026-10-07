import { createAdminClient } from "@/shared/lib/supabase/admin";

export async function getApiKeyByHash(
    hash: string
) {

    const supabase = await createAdminClient();

    const { data: record, error } = await supabase
        .from("developer_api_keys")
        .select("id, system_id, name, is_active, expires_at, systems!inner(owner_id)")
        .eq("key_hash", hash)
        .single();

    if (error) {
        if (error.code === "PGRST116") {
            return null;
        }

        throw error;
    }

    if (!record || !record.systems) {
        return null;
    }

    return {
        id: record.id,
        system_id: record.system_id,
        name: record.name,
        is_active: record.is_active,
        expires_at: record.expires_at,
        system_owner_id: (record.systems as { owner_id: string }).owner_id,
    };
}
