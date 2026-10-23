import { ArrowUpRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import ScrollReveal, { RevealWords } from "@/shared/_components/scroll-reveal";
import RollingText from "@/shared/_components/rolling-text";

const steps = ["discover", "activate", "collaborate"] as const;

export default async function AboutFlow() {
    const [t, locale] = await Promise.all([getTranslations("about.flow"), getLocale()]);
    const title = t("title");

    return (
        <section id="about-flow" aria-labelledby="about-flow-title" className="scroll-mt-8 border-b border-border px-4 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
            <div className="mx-auto max-w-[1440px]">
                <ScrollReveal><p className="mb-5 text-xs uppercase tracking-[0.12em] text-muted-foreground rtl:tracking-normal">{t("eyebrow")}</p></ScrollReveal>
                <ScrollReveal mode="words"><h2 id="about-flow-title" aria-label={title} className="max-w-3xl text-[clamp(2rem,4vw,3.5rem)] font-medium leading-[1.12] tracking-[-0.045em] rtl:leading-[1.4] rtl:tracking-normal"><span aria-hidden="true"><RevealWords text={title} /></span></h2></ScrollReveal>
                <ol className="mt-8 grid gap-8 sm:mt-12 md:grid-cols-3 md:gap-6 lg:gap-10">
                    {steps.map((id, index) => (
                        <li key={id} className="min-w-0">
                            <ScrollReveal delay={index * 0.06} className="h-full border-t border-border pt-6">
                                <span aria-hidden="true" className="font-mono text-sm text-muted-foreground">0{index + 1}</span>
                                <h3 className="mt-6 text-xl font-medium leading-snug">{t(`items.${id}.title`)}</h3>
                                <p className="mt-3 text-sm leading-7 text-muted-foreground">{t(`items.${id}.description`)}</p>
                            </ScrollReveal>
                        </li>
                    ))}
                </ol>
                <ScrollReveal delay={0.08} className="mt-8">
                    <Link href="/marketplace" data-wave-link className="inline-flex min-h-11 items-center gap-3 text-base text-neutral-100 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                        <RollingText text={t("explore")} words={locale === "ar"} />
                        <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 rtl:-rotate-90" />
                    </Link>
                </ScrollReveal>
            </div>
        </section>
    );
}
