"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import RollingText from "@/shared/_components/rolling-text";

export default function AllSystemsLink({ count, loading = false }: { count: number | null; loading?: boolean }) {
    const t = useTranslations("home.landing.allSystems");
    const locale = useLocale();
    const label = t("title");
    const formattedCount = count === null ? "—" : new Intl.NumberFormat(locale).format(count);
    const countLabel = `(${formattedCount})`;
    const labelSegments = locale === "ar" ? label.split(" ").length : Array.from(label).length;
    const totalSegments = labelSegments + Array.from(countLabel).length;

    return (
        <section id="all-systems" className="flex min-h-[55svh] w-full items-center justify-center px-5 py-20 text-white sm:py-30 border-b border-gray-500">
            <h2 className="w-full text-center text-[clamp(1.7rem,8vw,10rem)] font-normal leading-[1.2] tracking-[-0.055em]">
                <Link
                    href="/marketplace"
                    data-wave-link
                    aria-label={count === null ? t("browse") : t("browseCount", { count })}
                    aria-busy={loading || undefined}
                    className="group inline-flex max-w-full flex-wrap items-center justify-center gap-x-[0.22em] gap-y-2 align-middle focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-white"
                >
                    <RollingText text={label} words={locale === "ar"} segmentCount={totalSegments} />
                    <span dir="ltr" className="inline-flex">
                        <RollingText text={countLabel} offset={labelSegments} segmentCount={totalSegments} />
                    </span>
                </Link>
                {count === null && (
                    <span className="sr-only">{loading ? t("loading") : t("unavailable")}</span>
                )}
            </h2>
        </section>
    );
}
