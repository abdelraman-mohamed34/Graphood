import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getMarketplaceSystemsCount } from "@/shared/lib/supabase/services/systems/get-marketplace-systems-count.service";
import AllSystemsLink from "./all-systems-link";

export default async function AllSystems() {
    let count: number | null = null;

    try {
        // Public server read, following the marketplace page's service boundary.
        count = await getMarketplaceSystemsCount(createAdminClient());
    } catch {
        // Keep navigation available without presenting a failed count as zero.
    }

    return <AllSystemsLink count={count} />;
}
