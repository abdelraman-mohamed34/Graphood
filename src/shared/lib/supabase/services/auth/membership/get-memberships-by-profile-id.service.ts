// src/shared/lib/supabase/services/memberships/get-memberships-by-profile-id.service.ts

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Membership } from "@/shared/lib/schemas/memberships.schema";
import type { Tenant } from "@/shared/lib/schemas/tenants.schema";

export type MembershipWithTenant = Membership & { tenant: Tenant };

export async function getMembershipsByProfileId<T = MembershipWithTenant>(
    supabase: SupabaseClient,
    profileId: string
): Promise<T[]> {
    if (!profileId) {
        throw new Error("Profile ID is required.");
    }

    const { data, error } = await supabase
        .from("memberships")
        .select(`
            *,
            tenant:tenants(id, system_id, owner_id, subscription_id, name, slug, subdomain, status, logo_url, primary_color, email, phone, country, city, address, timezone, created_at, updated_at, custom_domain)
        `)
        .eq("profile_id", profileId);

    if (error) {
        throw error;
    }

    return (data ?? []) as T[];
}
