import { ArrowDown, Layers, ReceiptText, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import AnimatedCta from "@/shared/_components/animated-cta";
import ScrollReveal, { RevealWords } from "@/shared/_components/scroll-reveal";
import HeroVideoBackground from "@/shared/_components/hero-video-background";
import styles from "./about.module.css";

const layers = [
    { id: "marketplace", icon: Layers },
    { id: "orders", icon: ReceiptText },
    { id: "workspaces", icon: Users },
] as const;

export default async function AboutHero() {
    const t = await getTranslations("about.hero");
    const first = t("headline.first");
    const second = t("headline.second");
    const firstWords = first.split(/\s+/).length;
    const totalWords = firstWords + second.split(/\s+/).length;

    return (
        <>
            <section aria-labelledby="about-hero-title" className="relative isolate flex h-[50svh] min-h-80 flex-col justify-center overflow-hidden border-b border-border bg-[#191919] px-4 pt-4 pb-16 sm:px-8 lg:px-12">
                <HeroVideoBackground src="/videos/graphood_multi_microdots_ved.mp4" poster="/images/covers/graphood-hero-poster.jpg" overlay="light" labels={{ fallback: t("videoFallback"), pause: t("pauseVideo"), play: t("playVideo") }} />
                <div className="mx-auto w-full max-w-3xl shrink-0 text-center hidden">
                    <ScrollReveal className={styles.heroCopy}><p className="mb-3 text-xs uppercase tracking-[0.12em] text-neutral-600 rtl:tracking-normal">{t("eyebrow")}</p></ScrollReveal>
                    <ScrollReveal mode="words">
                        <h1 id="about-hero-title" aria-label={`${first} ${second}`} className="text-[clamp(1.5rem,4.5vw,3rem)] font-bold leading-[1.12] tracking-[-0.045em] text-[#141414]  rtl:leading-[1.4] rtl:tracking-normal">
                            <span aria-hidden="true" className="block"><RevealWords text={first} total={totalWords} /></span>
                            <span aria-hidden="true" className="block text-neutral-700"><RevealWords text={second} offset={firstWords} total={totalWords} /></span>
                        </h1>
                    </ScrollReveal>
                    <ScrollReveal delay={0.1}>
                        <p className={`${styles.heroCopy} mx-auto mt-3 max-w-xl text-sm leading-6 text-neutral-700 [text-shadow:0_1px_8px_#fff]`}>{t("description")}</p>
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                            <AnimatedCta href="/marketplace">{t("explore")}</AnimatedCta>
                        </div>
                    </ScrollReveal>
                </div>
                <ScrollReveal delay={0.16} className="absolute start-4 end-20 bottom-2 text-xs text-neutral-200 sm:start-8 sm:end-24 sm:bottom-3 lg:start-12 lg:end-28">
                    <a href="#about-flow" className="inline-flex min-h-11 items-center gap-2 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                        {t("scroll")}<ArrowDown aria-hidden="true" className="size-4" />
                    </a>
                </ScrollReveal>
            </section>
            <section aria-labelledby="about-ecosystem-title" className="border-b border-border px-4 py-10 sm:px-8 sm:py-12 lg:px-12">
                <div className="mx-auto max-w-[1440px]">
                    <ScrollReveal>
                        <div className="border border-border bg-[#191919] p-5 sm:p-8" role="group" aria-labelledby="about-ecosystem-title">
                            <div className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
                                <span dir="ltr" className="text-2xl font-bold tracking-[-0.05em]">Graphood<span className="text-muted-foreground">.</span></span>
                                <h2 id="about-ecosystem-title" className="text-sm font-normal text-muted-foreground">{t("ecosystem.title")}</h2>
                            </div>
                            <p className="mb-6 max-w-3xl text-base leading-8 text-muted-foreground">{t("ecosystem.description")}</p>
                            <ol className="grid gap-4 md:grid-cols-3">
                                {layers.map(({ id, icon: Icon }, index) => (
                                    <li key={id} className="min-w-0">
                                        <div className="flex h-full items-start gap-4 border border-border bg-background p-4 sm:p-5">
                                            <Icon aria-hidden="true" strokeWidth={1.5} className="mt-1 size-5 shrink-0 text-muted-foreground" />
                                            <div className="min-w-0 flex-1">
                                                <h3 className="text-base font-medium">{t(`ecosystem.${id}.title`)}</h3>
                                                <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(`ecosystem.${id}.description`)}</p>
                                            </div>
                                            <span aria-hidden="true" className="pt-1 font-mono text-xs text-muted-foreground">0{index + 1}</span>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        </div>
                    </ScrollReveal>
                </div>
            </section>
        </>
    );
}
