import { createAdminClient } from "../../admin";
import { copySystemPagesToTenant } from "../tenant-site/copy-system-pages.service";

export async function createTenantFromSubscription({
    subscriptionId,
}: {
    subscriptionId: string;
}) {
    const supabase = await createAdminClient();

    const { data: subscription, error: subscriptionError } = await supabase
        .from("subscriptions")
        .select("id, profile_id, system_id")
        .eq("id", subscriptionId)
        .single();

    if (subscriptionError || !subscription) {
        throw new Error("Subscription not found.");
    }

    if (!subscription.profile_id) {
        throw new Error("Subscription is not linked to a profile.");
    }

    const {
        data: existingTenant,
        error: existingTenantError,
    } = await supabase
        .from("tenants")
        .select("id")
        .eq("subscription_id", subscription.id)
        .maybeSingle();

    if (existingTenantError) {
        throw existingTenantError;
    }

    if (existingTenant) {
        return existingTenant;
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("email")
        .eq("id", subscription.profile_id)
        .single();

    if (profileError || !profile?.email) {
        throw new Error("Profile not found.");
    }

    const random = crypto.randomUUID().split("-")[0];

    const { data: tenant, error: tenantError } = await supabase
        .from("tenants")
        .insert({
            subscription_id: subscription.id,
            system_id: subscription.system_id,
            owner_id: subscription.profile_id,
            name: "Workspace",
            slug: `workspace-${random}`,
            email: profile.email,
            status: "ACTIVE",
        })
        .select("id")
        .single();

    if (tenantError) {
        throw tenantError;
    }

    // Copy system pages to tenant
    try {
        await copySystemPagesToTenant(
            supabase,
            subscription.system_id,
            tenant.id,
            subscription.profile_id,
        );
    } catch (pagesCopyError) {
        console.error("Failed to copy system pages to tenant:", pagesCopyError);
        // Don't fail provisioning if pages copy fails
        // Pages can be synced later or created manually
    }

    return tenant;
}
