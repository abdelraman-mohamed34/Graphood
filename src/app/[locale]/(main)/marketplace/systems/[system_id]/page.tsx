"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, Globe2, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { useTags } from "@/shared/lib/hooks/tags/use-tag";
import { useMarketplaceSystem } from "@/shared/lib/hooks/systems/use-marketplace-system";
import CheckoutButton from "./_components/check-out-btn";
import SystemFeedback from "./_components/system-feedback";
import SystemPreview from "./_components/system-preview";
import SystemDetailsSkeleton from "./_components/system-details-skeleton";
import styles from "./_components/system-details.module.css";

const MarkdownRenderer = dynamic(() => import("@/shared/_components/markdown-renderer").then((module) => module.MarkdownRenderer), {
    loading: () => <div className="min-h-48 animate-pulse border border-border bg-muted motion-reduce:animate-none" aria-hidden="true" />,
});

export default function Page() {
    const { system_id: systemId } = useParams<{ system_id: string }>();
    const locale = useLocale();
    const t = useTranslations("marketplace.details");
    const { data: availableTags = [], error: tagsError } = useTags();
    const { data: system, isLoading, error, refetch, isFetching } = useMarketplaceSystem(systemId);

    if (isLoading) return <SystemDetailsSkeleton label={t("loading")} />;

    if (error || !system) {
        return (
            <main className={`${styles.page} flex min-h-[50svh] flex-col items-center justify-center gap-5 bg-background px-4 text-center text-foreground`}>
                <p role="alert" className="text-lg">{t("error")}</p>
                <button type="button" disabled={isFetching} onClick={() => void refetch()} className="inline-flex min-h-11 items-center gap-2 border border-white px-5 text-sm hover:bg-white hover:text-[#141414] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:opacity-50"><RotateCcw aria-hidden="true" className="size-4" />{t("retry")}</button>
                <Link href="/marketplace" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"><ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />{t("backToMarketplace")}</Link>
            </main>
        );
    }

    const systemTags = availableTags.filter((tag) => system.tags?.includes(tag.id));
    const currency = system.currency || "EGP";
    let formattedPrice = t("priceUnavailable");
    const hasStarterPrice = typeof system.starter_price === "number" && Number.isFinite(system.starter_price);
    if (hasStarterPrice) {
        try {
            formattedPrice = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 2 }).format(system.starter_price);
        } catch {
            formattedPrice = `${new Intl.NumberFormat(locale).format(system.starter_price)} ${currency}`;
        }
    }
    const createdAt = system.created_at ? new Date(system.created_at) : null;
    const validCreatedAt = createdAt && !Number.isNaN(createdAt.getTime());

    return (
        <main className={`${styles.page} mx-auto w-full max-w-[1440px] min-w-0 bg-background px-4 py-8 text-start text-foreground sm:px-8 lg:px-12 lg:py-12`}>
            <header className="mb-8 border-b border-border pb-8 sm:mb-10 sm:pb-10">
                <p className="mb-5 text-xs uppercase tracking-[0.12em] text-muted-foreground rtl:tracking-normal">{t("systemOverview")}</p>
                <div className="flex items-start gap-4 sm:items-center sm:gap-6">
                    <div className="relative size-16 shrink-0 overflow-hidden border border-border bg-card">
                        <SystemPreview key={system.icon_url} src={system.icon_url} alt="" compact />
                    </div>
                    <div className="min-w-0">
                        <h1 className="break-words text-[clamp(2rem,4vw,4rem)] font-bold leading-[1.1] tracking-[-0.045em] [overflow-wrap:anywhere] rtl:leading-[1.3] rtl:tracking-normal"><bdi>{system.name}</bdi></h1>
                        <p className="mt-2 text-xs text-muted-foreground sm:text-sm"><span>{t("slug")}: </span><bdi className="break-all font-mono">{system.slug}</bdi></p>
                    </div>
                </div>
                {system.description && <p className="mt-6 max-w-3xl break-words text-base leading-8 text-muted-foreground sm:text-lg">{system.description}</p>}
            </header>

            <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
                <div className="contents min-w-0 lg:block lg:space-y-12">
                    <section className="relative order-1 aspect-[16/9] min-w-0 overflow-hidden border border-border bg-card" aria-label={t("imageAlt", { name: system.name })}>
                        <SystemPreview key={system.image_url} src={system.image_url} alt={t("imageAlt", { name: system.name })} fallbackLabel={t("imageFallback")} />
                    </section>

                    <section className={`${styles.documentation} order-3 min-w-0 border-t border-border pt-8`} aria-labelledby="system-readme-heading">
                        <div className="mb-6 flex items-center gap-4">
                            <span aria-hidden="true" className="text-xs text-muted-foreground">01</span>
                            <h2 id="system-readme-heading" className="text-2xl font-medium tracking-tight rtl:tracking-normal sm:text-3xl">{t("readme")}</h2>
                        </div>
                        {system.readme?.trim() ? <MarkdownRenderer markdown={system.readme} /> : <p className="border border-dashed border-border px-6 py-10 text-sm leading-7 text-muted-foreground">{t("noReadme")}</p>}
                    </section>

                    <SystemFeedback systemId={systemId} />
                </div>

                <aside className="order-2 min-w-0 border border-border bg-card p-5 sm:p-6 lg:sticky lg:top-6" aria-labelledby="system-price-heading">
                    <p id="system-price-heading" className="text-xs uppercase tracking-[0.1em] text-muted-foreground rtl:tracking-normal">{t("starterPlan")}</p>
                    <p className="mt-4 break-words text-4xl font-medium leading-tight tracking-tight rtl:tracking-normal"><bdi>{formattedPrice}</bdi></p>
                    {hasStarterPrice && <p className="mt-2 text-sm text-muted-foreground">{t("perMonth")}</p>}
                    <div className="mt-6"><CheckoutButton systemId={systemId} /></div>
                    <p className="mt-4 text-sm leading-6 text-muted-foreground">{t("pricingNote")}</p>

                    <dl className="mt-6 border-t border-border text-sm">
                        <div className="border-b border-border py-5">
                            <dt className="mb-3 text-muted-foreground">{t("categories")}</dt>
                            <dd className="flex flex-wrap gap-2">
                                {tagsError ? <p className="text-muted-foreground">{t("categoriesUnavailable")}</p> : systemTags.length ? systemTags.map((tag) => <span key={tag.id} className="max-w-full break-words border border-border px-2.5 py-1.5 text-xs">{locale === "ar" ? tag.name_ar : tag.name_en}</span>) : <span className="text-muted-foreground">{t("noCategories")}</span>}
                            </dd>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
                            <dt className="inline-flex items-center gap-2 text-muted-foreground"><Globe2 aria-hidden="true" className="size-4" />{t("accessStatus")}</dt>
                            <dd>{t(system.is_public ? "publicAccess" : "privateAccess")}</dd>
                        </div>
                        {validCreatedAt && <div className="flex flex-wrap items-center justify-between gap-3 pt-5">
                            <dt className="inline-flex items-center gap-2 text-muted-foreground"><CalendarDays aria-hidden="true" className="size-4" />{t("createdAt")}</dt>
                            <dd><time dateTime={system.created_at!}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(createdAt!)}</time></dd>
                        </div>}
                    </dl>
                </aside>
            </div>
        </main>
    );
}
