type InsertMembershipData = {
    profileId: string,
    tenantId: string,
    role: string,
    invited_by: string
}

export async function insertMembership(supabase: SupabaseClient, data: InsertMembershipData) {
    const { profileId, tenantId, role, invited_by } = data

    const { error } = await supabase
        .from('memberships')
        .insert({
            profile_id: profileId,
            tenant_id: tenantId,
            current_tenant_id: tenantId,
            role: role,
            invited_by: invited_by,
            status: "ACTIVE",
            joined_at: new Date().toISOString()
        })

    if (!error && (role === "ADMIN" || role === "OWNER")) {
        scheduleClinicsAdminSync(tenantId);
    }

    return { error }
}
import type { SupabaseClient } from "@supabase/supabase-js"
import { scheduleClinicsAdminSync } from "@/shared/lib/webhooks/clinics-admin-sync";
