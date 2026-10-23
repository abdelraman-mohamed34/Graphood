"use client";

import { useQuery } from "@tanstack/react-query";
import { getMarketplaceAccessAction } from "@/shared/lib/actions/billing/marketplace-access.action";
import { queryKeys } from "@/shared/lib/query";

export function useMarketplaceAccess(systemId: string, userId?: string) {
    return useQuery({
        queryKey: queryKeys.systems.marketplaceAccess(systemId, userId),
        queryFn: () => getMarketplaceAccessAction({ systemId }),
        enabled: Boolean(userId),
    });
}
