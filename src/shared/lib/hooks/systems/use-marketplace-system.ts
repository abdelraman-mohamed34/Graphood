"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/shared/lib/supabase/client";
import { getSystemById } from "@/shared/lib/supabase/services/systems";
import type { System } from "@/shared/lib/schemas/systems.schema";
import { queryCachePolicy, queryKeys } from "@/shared/lib/query";

type MarketplaceSystemDetails = Pick<System, "id" | "name" | "slug" | "description" | "readme" | "icon_url" | "image_url" | "tags" | "is_public" | "starter_price" | "currency" | "created_at">;

/** Preserves the marketplace's established browser read and server hydration key. */
export function useMarketplaceSystem(systemId: string) {
    return useQuery({
        queryKey: queryKeys.systems.detail(systemId),
        queryFn: () => getSystemById(systemId, createClient()) as Promise<MarketplaceSystemDetails | null>,
        enabled: Boolean(systemId),
        ...queryCachePolicy.standard,
    });
}
