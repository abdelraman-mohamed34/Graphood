import { ReactNode } from "react";
import {
  dehydrate,
  HydrationBoundary,
} from "@tanstack/react-query";

import { getSubscriptionByTenantID } from "@/shared/lib/supabase/services/subscriptions";
import { requireMembership } from "@/shared/lib/auth/requires/require-membership";
import { requireUser } from "@/shared/lib/auth/requires/require-user";
import { createQueryClient, queryKeys } from "@/shared/lib/query";

type QuickViewLayoutProps = {
  children: ReactNode;
  params: Promise<{
    locale: string;
    tenant_slug: string;
  }>;
};

export default async function QuickViewLayout({
  children,
  params,
}: QuickViewLayoutProps) {
  const { locale, tenant_slug } = await params;

  const queryClient = createQueryClient();

  const { user, supabase } = await requireUser(locale);

  const membership = await requireMembership({
    tenantSlug: tenant_slug,
    userId: user.id,
    supabase,
    redirectTo: `/${locale}/workspaces?error=unauthorized`,
  });

  await queryClient.prefetchQuery({
    queryKey: queryKeys.tenants.subscription(membership.tenant_id),
    queryFn: () =>
      getSubscriptionByTenantID(
        supabase,
        membership.tenant_id
      ),
  });

  // Subscription check is now handled by parent tenant layout

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      {children}
    </HydrationBoundary>
  );
}
