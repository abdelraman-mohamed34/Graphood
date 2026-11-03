"use server";

import { ReactNode } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { unstable_noStore } from "next/cache";
import {
    dehydrate,
    HydrationBoundary,
} from "@tanstack/react-query";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./dashboard/_components/app-sidebar";
import { requireUser } from "@/shared/lib/auth/requires/require-user";
import { requireMembership } from "@/shared/lib/auth/requires/require-membership";
import { hasPermission } from "@/shared/lib/auth/requires/require-permission";
import { getMembershipsByTenantSlug } from "@/shared/lib/supabase/services/memberships/get-memberships-by-slug.service";
import { getSubscriptionByTenantID } from "@/shared/lib/supabase/services/subscriptions";
import { requireSubscription } from "@/shared/lib/auth/requires/require-subscription";
import { createQueryClient, queryKeys } from "@/shared/lib/query";

interface TenantLayoutProps {
    children: ReactNode;
    params: Promise<{
        locale: string;
        tenant_slug: string;
    }>;
}

export default async function TenantLayout({
    children,
    params,
}: TenantLayoutProps) {
    // Force dynamic rendering - disable Next.js caching for subscription checks
    unstable_noStore();

    const { locale, tenant_slug } = await params;

    const queryClient = createQueryClient();

    const { user, supabase } = await requireUser(locale);

    const membership = await requireMembership({
        supabase,
        tenantSlug: tenant_slug,
        userId: user.id,
        redirectTo: `/${locale}/workspaces?error=unauthorized`,
    });

    if (!hasPermission(membership, "dashboard.read")) {
        redirect(`/${locale}/workspaces?error=unauthorized`);
    }

    queryClient.setQueryData(
        queryKeys.tenants.membership(tenant_slug, user.id),
        membership
    );

    await queryClient.prefetchQuery({
        queryKey: queryKeys.tenants.memberships(tenant_slug),
        queryFn: () =>
            getMembershipsByTenantSlug({
                supabase,
                tenantSlug: tenant_slug,
            }),
    });

    // Check subscription status - redirect to subscription page if expired
    // Allow access to subscription page itself even when expired
    const headersList = await headers();
    const cleanPath = headersList.get("x-graphood-pathname") || "";
    const isSubscriptionPage = cleanPath.includes("/dashboard/subscription");

    const subscription = await getSubscriptionByTenantID(supabase, membership.tenant_id);
    const { isActive: isSubscriptionActive } = requireSubscription(subscription);

    if (!isSubscriptionActive && !isSubscriptionPage) {
        redirect(`/${locale}/${tenant_slug}/dashboard/subscription?reason=expired`);
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            {children}
        </HydrationBoundary>
    );
}
