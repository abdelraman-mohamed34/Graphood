"use client";

import { ArrowDown, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import AnimatedCta from "@/shared/_components/animated-cta";
import ScrollReveal, { RevealWords } from "@/shared/_components/scroll-reveal";
import HeroVideoBackground from "@/shared/_components/hero-video-background";
import styles from "./marketplace.module.css";

// Temporary, compressed excerpt of the existing Home clip. Replace these two assets with the final film.
// Source: https://videos.pexels.com/video-files/34798628/14753921_2560_1440_60fps.mp4
const HERO_VIDEO = "/videos/marketplace-placeholder.mp4";
const HERO_POSTER = "/images/covers/marketplace-placeholder.jpg";

interface MarketplaceHeroProps {
    query: string;
    onQueryChange: (value: string) => void;
    onSearch: () => void;
}

export default function MarketplaceHero({ query, onQueryChange, onSearch }: MarketplaceHeroProps) {
    const t = useTranslations("marketplace");
    const firstLine = t("hero.titleLineOne");
    const secondLine = t("hero.titleLineTwo");
    const firstLineWords = firstLine.split(/\s+/).length;
    const totalWords = firstLineWords + secondLine.split(/\s+/).length;

    return (
        <section aria-labelledby="marketplace-hero-heading" className="relative isolate flex h-[50svh] flex-col justify-center overflow-hidden border-b border-border bg-[#191919] px-4 pt-4 pb-16 sm:px-8 lg:px-12">
            <HeroVideoBackground src={HERO_VIDEO} poster={HERO_POSTER} labels={{ fallback: t("hero.videoFallback"), pause: t("hero.pauseVideo"), play: t("hero.playVideo") }} />

            <div className="mx-auto w-full max-w-3xl shrink-0 text-center">
                <ScrollReveal className={`${styles.heroCopy} mb-3`}>
                    <p className="text-xs uppercase tracking-[0.14em] text-neutral-300 rtl:tracking-normal">{t("hero.eyebrow")}</p>
                </ScrollReveal>
                <ScrollReveal mode="words" delay={0.04}>
                    <h1 id="marketplace-hero-heading" aria-label={`${firstLine} ${secondLine}`} className={`${styles.heroTitle} text-[clamp(1.5rem,min(4.5vw,4.5svh),3rem)] font-bold leading-[1.05] tracking-[-0.055em] text-white rtl:leading-[1.25] rtl:tracking-normal`}>
                        <span aria-hidden="true"><RevealWords text={firstLine} total={totalWords} /><br /><span className="text-neutral-300"><RevealWords text={secondLine} offset={firstLineWords} total={totalWords} /></span></span>
                    </h1>
                </ScrollReveal>
                <ScrollReveal delay={0.1} className={`${styles.heroCopy} mx-auto mt-3 max-w-xl`}>
                    <p className="text-sm leading-6 text-neutral-300">{t("hero.description")}</p>
                </ScrollReveal>

                <ScrollReveal delay={0.16}>
                    <form role="search" onSubmit={(event) => { event.preventDefault(); onSearch(); }} className="mx-auto mt-4 flex max-w-2xl items-center border border-white/40 bg-[#141414]/85 p-1.5 focus-within:border-white">
                        <label htmlFor="marketplace-search" className="sr-only">{t("search.placeholder")}</label>
                        <Search aria-hidden="true" className="ms-3 hidden size-5 shrink-0 text-neutral-400 min-[360px]:block" />
                        <input id="marketplace-search" type="search" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder={t("search.placeholder")} autoComplete="off" className="min-w-0 flex-1 bg-transparent px-3 py-3 text-base text-white outline-none placeholder:text-neutral-400 sm:px-4" />
                        <AnimatedCta type="submit" className="shrink-0 text-sm md:text-base">{t("search.button")}</AnimatedCta>
                    </form>
                </ScrollReveal>
            </div>

            <ScrollReveal delay={0.2} className="absolute start-4 end-20 bottom-2 flex items-center gap-4 text-xs text-neutral-300 sm:start-8 sm:end-24 sm:bottom-3 lg:start-12 lg:end-28">
                <button type="button" onClick={onSearch} className="inline-flex min-h-11 items-center gap-2 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                    {t("hero.browse")}<ArrowDown aria-hidden="true" className="size-4" />
                </button>
            </ScrollReveal>
        </section>
    );
}
