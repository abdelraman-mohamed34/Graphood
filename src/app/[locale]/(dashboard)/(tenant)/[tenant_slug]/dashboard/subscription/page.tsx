"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { SidebarInset } from "@/components/ui/sidebar";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

import { Dir } from "@/shared/_components/dir";
import DashboardContainer from "@/shared/_components/dashboard-container";

import { SiteHeader } from "../_components/site-header";

import SubscriptionOverview from "./_components/subscription-overview";
import UsageCards from "./_components/usage-cards";
import PlanLimits from "./_components/plan-limits";
import BillingSummary from "./_components/billing-summary";

import {
    useSubscription,
    useTenant,
    useTenantUsage,
} from "@/shared/lib/hooks";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

function SubscriptionSkeleton() {
    return (
        <div className="space-y-5">
            {/* Overview */}
            <div className="space-y-4 rounded-xl border p-6">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-72" />

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    {Array.from({ length: 5 }).map((_, index) => (
                        <div
                            key={index}
                            className="space-y-3 rounded-lg border p-4"
                        >
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-7 w-20" />
                        </div>
                    ))}
                </div>
            </div>

            {/* Usage */}
            <div className="space-y-4">
                <Skeleton className="h-6 w-32" />

                <div className="grid gap-4 sm:grid-cols-2">
                    {Array.from({ length: 2 }).map((_, index) => (
                        <div
                            key={index}
                            className="space-y-4 rounded-xl border p-5"
                        >
                            <Skeleton className="h-5 w-32" />
                            <Skeleton className="h-8 w-20" />
                            <Skeleton className="h-2 w-full" />
                        </div>
                    ))}
                </div>
            </div>

            {/* Limits */}
            <div className="space-y-4 rounded-xl border p-6">
                <Skeleton className="h-6 w-40" />

                {Array.from({ length: 2 }).map((_, index) => (
                    <Skeleton
                        key={index}
                        className="h-10 w-full"
                    />
                ))}
            </div>

            {/* Billing */}
            <div className="space-y-4 rounded-xl border p-6">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-20 w-full" />
            </div>
        </div>
    );
}

export default function SubscriptionPage() {
    const t = useTranslations("dashboard.subscription");
    const searchParams = useSearchParams();
    const reason = searchParams.get("reason");

    const { tenantId } = useTenant();
    const { subscription, isLoading: subscriptionLoading, capabilities } = useSubscription(tenantId ?? undefined);

    const {
        isLoading: usageLoading,
    } = useTenantUsage();

    const isLoading =
        subscriptionLoading || usageLoading;

    // Show expired subscription message immediately
    if (reason === "expired" && !capabilities.isActive) {
        return (
            <SidebarInset>
                <SiteHeader title={t("title")} />
                <Dir />

                <DashboardContainer className="space-y-5">
                    <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertTitle>{t("expired.title")}</AlertTitle>
                        <AlertDescription>
                            {t("expired.description")}
                        </AlertDescription>
                    </Alert>

                    {subscription && (
                        <SubscriptionOverview
                            subscription={subscription}
                        />
                    )}
                </DashboardContainer>
            </SidebarInset>
        );
    }

    if (isLoading) {
        return (
            <SidebarInset>
                <SiteHeader title={t("title")} />
                <Dir />

                <DashboardContainer className="space-y-5">
                    <SubscriptionSkeleton />
                </DashboardContainer>
            </SidebarInset>
        );
    }

    if (!subscription) {
        return null;
    }

    return (
        <SidebarInset>
            <SiteHeader title={t("title")} />
            <Dir />

            <DashboardContainer className="space-y-5">
                <SubscriptionOverview
                    subscription={subscription}
                />

                <UsageCards />

                <PlanLimits />

                <BillingSummary />
            </DashboardContainer>
        </SidebarInset>
    );
}
