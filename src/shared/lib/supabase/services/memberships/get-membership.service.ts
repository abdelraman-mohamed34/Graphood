// src/shared/lib/supabase/services/memberships/get-membership.service.ts

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { membershipSchema } from "@/shared/lib/schemas/memberships.schema";
import { tenantSchema } from "@/shared/lib/schemas/tenants.schema";

interface GetMembershipParams {
    userId: string;
    tenantSlug: string;
    supabase: SupabaseClient;
}

const membershipWithTenantSchema = membershipSchema.extend({
    tenant: tenantSchema.nullable().optional(),
});

export type MembershipWithTenant = z.infer<
    typeof membershipWithTenantSchema
>;

export async function getMembershipBySlug({
    userId,
    tenantSlug,
    supabase,
}: GetMembershipParams): Promise<MembershipWithTenant | null> {
    const { data, error } = await supabase
        .from("memberships")
        .select(`
            id,
            profile_id,
            tenant_id,
            current_tenant_id,
            role,
            permissions,
            status,
            invited_by,
            joined_at,
            created_at,
            updated_at,
            tenant:tenants!inner(id, system_id, owner_id, subscription_id, name, slug, subdomain, status, logo_url, primary_color, email, phone, country, city, address, timezone, created_at, updated_at, custom_domain)
        `)
        .eq("profile_id", userId)
        .eq("tenants.slug", tenantSlug)
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!data) {

        return null;
    }

    const sanitizedData = {
        ...data,
        permissions: data.permissions ?? [],
        tenant: Array.isArray(data.tenant)
            ? data.tenant[0] ?? null
            : data.tenant ?? null,
    };

    const parsed =
        membershipWithTenantSchema.safeParse(sanitizedData);

    if (!parsed.success) {


        throw new Error(
            "Membership validation failed. Check server logs for details."
        );
    }

    return parsed.data;
}