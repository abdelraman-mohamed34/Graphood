"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Layers, RotateCcw, Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { useTags } from "@/shared/lib/hooks/tags/use-tag";
import { useSystems } from "@/shared/lib/hooks/systems/use-systems";
import ScrollReveal from "@/shared/_components/scroll-reveal";
import MarketplaceHero from "./marketplace-hero";
import SystemCard from "./system-card";
import styles from "./marketplace.module.css";

const filterClassName = "inline-flex min-h-11 shrink-0 items-center border px-4 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none";

export default function MarketplaceExplorer() {
    const t = useTranslations("marketplace");
    const locale = useLocale();
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("all");
    const deferredQuery = useDeferredValue(searchQuery);
    const resultsHeading = useRef<HTMLHeadingElement>(null);
    const { data: systems = [], isLoading, error, refetch, isFetching } = useSystems();
    const { data: tags = [], error: tagsError } = useTags();
    // Systems already include resolved tags, so filtering remains available if the tag request fails.
    const categories = tags.length ? tags : Array.from(new Map(systems.flatMap((system) => system.tags).map((tag) => [tag.id, tag])).values());

    const filteredSystems = useMemo(() => {
        const query = deferredQuery.trim().toLocaleLowerCase();
        return systems.filter((system) => {
            const searchableText = [system.name, system.description, ...system.tags.flatMap((tag) => [tag.name_en, tag.name_ar, tag.slug])].join(" ").toLocaleLowerCase();
            return (!query || searchableText.includes(query)) && (selectedCategory === "all" || system.tags.some((tag) => tag.id === selectedCategory));
        });
    }, [deferredQuery, selectedCategory, systems]);

    const hasFilters = Boolean(searchQuery.trim()) || selectedCategory !== "all";
    const clearFilters = () => { setSearchQuery(""); setSelectedCategory("all"); };
    const showResults = () => {
        resultsHeading.current?.focus({ preventScroll: true });
        resultsHeading.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    };

    return (
        <main className={`${styles.page} min-w-0 bg-background text-foreground`}>
            <MarketplaceHero query={searchQuery} onQueryChange={setSearchQuery} onSearch={showResults} />

            <section aria-labelledby="marketplace-heading" className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
                <ScrollReveal>
                    <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                        <div className="min-w-0 max-w-3xl">
                            <p className="mb-4 text-xs uppercase tracking-[0.12em] text-muted-foreground rtl:tracking-normal">{t("content.eyebrow")}</p>
                            <h2 id="marketplace-heading" ref={resultsHeading} tabIndex={-1} className="scroll-mt-8 text-[clamp(2rem,3.8vw,3.5rem)] font-medium leading-[1.12] tracking-[-0.045em] outline-none rtl:leading-[1.4] rtl:tracking-normal">
                                {t("content.title")}
                            </h2>
                        </div>
                        <p role="status" aria-live="polite" aria-atomic="true" className="shrink-0 text-sm text-muted-foreground">
                            {isLoading ? t("loading") : error ? t("error") : t("content.results", { count: filteredSystems.length })}
                        </p>
                    </header>
                </ScrollReveal>

                <ScrollReveal delay={0.06} className="my-8 flex min-w-0 flex-col gap-4 border-y border-border py-4 sm:my-10 sm:flex-row sm:items-center">
                    <div role="group" aria-label={t("filters.label")} className="flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 py-1 sm:flex-wrap">
                        {[{ id: "all", name_en: t("categories.all"), name_ar: t("categories.all") }, ...categories].map((tag) => (
                            <button key={tag.id} type="button" aria-pressed={selectedCategory === tag.id} onClick={() => setSelectedCategory(tag.id)} className={`${filterClassName} ${selectedCategory === tag.id ? "border-white bg-white text-[#141414]" : "border-border text-muted-foreground hover:border-neutral-500 hover:text-white"}`}>
                                {locale === "ar" ? tag.name_ar : tag.name_en}
                            </button>
                        ))}
                    </div>
                    {hasFilters && (
                        <button type="button" onClick={clearFilters} className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start px-1 text-sm text-muted-foreground hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:self-auto">
                            {t("filters.clear")}<X className="size-4" aria-hidden="true" />
                        </button>
                    )}
                </ScrollReveal>
                {tagsError && <p role="status" className="mb-6 text-sm text-muted-foreground">{t("filters.unavailable")}</p>}

                <div aria-busy={isLoading || undefined}>
                    {isLoading ? (
                        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
                            {Array.from({ length: 6 }, (_, index) => (
                                <div key={index} className="animate-pulse motion-reduce:animate-none">
                                    <div className="aspect-[16/10] bg-muted" />
                                    <div className="mt-5 h-6 w-2/3 bg-muted" />
                                    <div className="mt-3 h-4 w-full bg-muted" />
                                </div>
                            ))}
                        </div>
                    ) : error ? (
                        <div role="alert" className="flex flex-col items-center gap-5 border border-border px-6 py-16 text-center">
                            <p className="text-lg">{t("error")}</p>
                            <button type="button" disabled={isFetching} onClick={() => void refetch()} className={`${filterClassName} gap-2 border-white hover:bg-white hover:text-[#141414] disabled:opacity-50`}>
                                <RotateCcw aria-hidden="true" className="size-4" />{t("retry")}
                            </button>
                        </div>
                    ) : !filteredSystems.length ? (
                        <div className="flex flex-col items-center gap-4 border border-border px-6 py-16 text-center">
                            <Layers aria-hidden="true" className="mb-2 size-8 text-muted-foreground" />
                            <h3 className="text-2xl font-medium">{t("empty.title")}</h3>
                            <p className="max-w-md text-sm leading-6 text-muted-foreground">{t("empty.description")}</p>
                            {hasFilters && <button type="button" onClick={clearFilters} className={`${filterClassName} mt-2 gap-2 border-white hover:bg-white hover:text-[#141414]`}><Search aria-hidden="true" className="size-4" />{t("filters.clear")}</button>}
                        </div>
                    ) : (
                        <div className="grid min-w-0 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-12">
                            {filteredSystems.map((system, index) => (
                                <ScrollReveal key={system.id} delay={(index % 3) * 0.06} className="flex [&>article]:w-full">
                                    <SystemCard system={system} />
                                </ScrollReveal>
                            ))}
                        </div>
                    )}
                </div>
            </section>
        </main>
    );
}
