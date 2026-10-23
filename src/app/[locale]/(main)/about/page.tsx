import { ArrowUpRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import AboutExperience from "@/components/about/AboutExperience";
import type { Metadata } from "next";
import { isAppLocale, publicMetadata } from "@/shared/lib/seo";
import AnimatedCta from "@/shared/_components/animated-cta";
import ScrollReveal, { RevealWords } from "@/shared/_components/scroll-reveal";
import RollingText from "@/shared/_components/rolling-text";
import styles from "@/components/about/about.module.css";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    if (!isAppLocale(locale)) return {};
    const t = await getTranslations({ locale, namespace: "seo.about" });
    return publicMetadata({ locale, path: "/about", title: t("title"), description: t("description") });
}

export default async function AboutPage() {
    const [t, locale] = await Promise.all([getTranslations("about"), getLocale()]);
    const ctaTitle = t("cta.title");

    return (
        <main className={`${styles.page} min-w-0 bg-background text-start text-foreground`}>

            <AboutExperience />

            <section aria-labelledby="about-cta-title" className="px-4 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
                <div className="mx-auto max-w-[1440px]">
                    <div className="grid min-w-0 items-end gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-16">
                        <div>
                            <ScrollReveal><p className="mb-5 text-xs uppercase tracking-[0.12em] text-muted-foreground rtl:tracking-normal">{t("cta.eyebrow")}</p></ScrollReveal>
                            <ScrollReveal mode="words"><h2 id="about-cta-title" aria-label={ctaTitle} className="max-w-3xl text-[clamp(2rem,4vw,3.5rem)] font-medium leading-[1.12] tracking-[-0.045em] rtl:leading-[1.4] rtl:tracking-normal"><span aria-hidden="true"><RevealWords text={ctaTitle} /></span></h2></ScrollReveal>
                        </div>
                        <ScrollReveal delay={0.08}>
                            <p className="max-w-lg text-base leading-8 text-muted-foreground">{t("cta.description")}</p>
                            <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-4">
                                <AnimatedCta href="/marketplace">{t("cta.button")}</AnimatedCta>
                                <Link href="/contact" data-wave-link className="inline-flex min-h-11 items-center gap-3 text-sm text-neutral-100 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                                    <RollingText text={t("cta.contact")} words={locale === "ar"} />
                                    <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 rtl:-rotate-90" />
                                </Link>
                            </div>
                        </ScrollReveal>
                    </div>
                </div>
            </section>
        </main>
    );
}
