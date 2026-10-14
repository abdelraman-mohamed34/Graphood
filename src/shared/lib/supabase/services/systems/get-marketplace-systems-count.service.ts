import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/shared/types/database.types";

/** Uses the same public visibility rules as getMarketplaceSystems. */
export async function getMarketplaceSystemsCount(client: SupabaseClient<Database>): Promise<number> {
    const { count, error } = await client
        .from("systems")
        .select("id", { count: "exact", head: true })
        .eq("is_public", true)
        .eq("status", "ACTIVE");

    if (error) throw new Error("Failed to fetch marketplace systems count.");
    if (count === null) throw new Error("Marketplace systems count was not returned.");

    return count;
}
