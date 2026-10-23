"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/shared/lib/auth/auth-context";
import { useMarketplaceAccess } from "@/shared/lib/hooks/billings/use-marketplace-access";
import AnimatedCta from "@/shared/_components/animated-cta";

export default function CheckoutButton({ systemId }: { systemId: string }) {
    const t = useTranslations("marketplace.details");
    const router = useRouter();
    const { user, isLoading } = useAuth();
    const accessQuery = useMarketplaceAccess(systemId, user?.id);
    const access = accessQuery.data;

    const handleClick = () => {
        if (!user) {
            toast.error(t("signInRequired"));
            return;
        }

        if (access?.tenantSlug && access.licenseType !== "SUBSCRIPTION") {
            router.push(`/${access.tenantSlug}/dashboard/quickview`);
            return;
        }

        router.push(`/marketplace/systems/${systemId}/get`);
    };

    return (
        <AnimatedCta onClick={handleClick} disabled={isLoading || accessQuery.isLoading} isLoading={isLoading || accessQuery.isLoading} className="w-full text-base md:text-lg">
            {access?.tenantSlug ? t(access.licenseType === "SUBSCRIPTION" ? "upgradePlan" : "openWorkspace") : t("getNow")}
        </AnimatedCta>
    );
}
