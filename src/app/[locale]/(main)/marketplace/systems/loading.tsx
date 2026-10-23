"use client";

import { useTranslations } from "next-intl";
import SystemDetailsSkeleton from "./[system_id]/_components/system-details-skeleton";

/** Covers the system layout's data fetch as well as the detail page itself. */
export default function SystemDetailsLoading() {
    const t = useTranslations("marketplace.details");
    return <SystemDetailsSkeleton label={t("loading")} />;
}
