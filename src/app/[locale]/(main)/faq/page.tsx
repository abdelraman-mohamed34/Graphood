import type { Metadata } from "next";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { JsonLd } from "@/shared/_components/json-ld";
import { isAppLocale, publicMetadata } from "@/shared/lib/seo";
import AnimatedCta from "@/shared/_components/animated-cta";
import RollingText from "@/shared/_components/rolling-text";
import ScrollReveal from "@/shared/_components/scroll-reveal";
import SectionContents from "@/shared/_components/section-contents";
import styles from "./faq.module.css";

const groups = [
    { id: "choosing", questions: ["platform", "licensing", "preview"] },
    { id: "purchases", questions: ["payment", "activation", "refunds"] },
    { id: "workspaces", questions: ["workspace", "team", "domains"] },
] as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    if (!isAppLocale(locale)) return {};
    const t = await getTranslations({ locale, namespace: "seo.faq" });
    return publicMetadata({ locale, path: "/faq", title: t("title"), description: t("description") });
}

export default async function FAQPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "faqPage" });

    return (
        <main dir={locale === "ar" ? "rtl" : "ltr"} className={`${styles.page} min-w-0 bg-background text-start text-foreground`}>
            <JsonLd data={{
                "@context": "https://schema.org", "@type": "FAQPage",
                mainEntity: groups.flatMap(({ questions }) => questions.map((key) => ({
                    "@type": "Question", name: t(`items.${key}.question`),
                    acceptedAnswer: { "@type": "Answer", text: t(`items.${key}.answer`) },
                }))),
            }} />

            <header className="border-b border-border px-4 py-12 sm:px-8 sm:py-16 lg:px-12">
                <ScrollReveal>
                    <p className="mb-6 text-xs uppercase tracking-[0.12em] text-muted-foreground rtl:tracking-normal">{t("eyebrow")}</p>
                    <h1 className="text-[clamp(2.25rem,5.5vw,4.5rem)] font-medium leading-[1.08] tracking-[-0.045em] rtl:leading-[1.4] rtl:tracking-normal">{t("title")}</h1>
                    <p className="mt-6 max-w-3xl text-base leading-8 text-muted-foreground sm:text-lg">{t("description")}</p>
                </ScrollReveal>
            </header>

            <div className={styles.layout}>
                <aside className={styles.sidebar}>
                    <SectionContents title={t("topicsTitle")} items={groups.map(({ id }) => ({ id: `faq-${id}`, title: t(`groups.${id}`) }))} />
                </aside>

                <div className="min-w-0 space-y-10 sm:space-y-12">
                    {groups.map(({ id, questions }, groupIndex) => (
                        <section id={`faq-${id}`} key={id} aria-labelledby={`faq-${id}-title`} tabIndex={-1} className="scroll-mt-8 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-light">
                            <ScrollReveal>
                                <div className="mb-5 flex items-center gap-4">
                                    <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">{String(groupIndex + 1).padStart(2, "0")}</span>
                                    <h2 id={`faq-${id}-title`} className="text-2xl font-medium tracking-tight rtl:leading-relaxed rtl:tracking-normal sm:text-3xl">{t(`groups.${id}`)}</h2>
                                </div>
                                <div className="border-t border-border">
                                    {questions.map((key, index) => (
                                        <details id={`faq-${key}`} key={key} className={styles.question} open={groupIndex === 0 && index === 0}>
                                            <summary className={styles.summary}>
                                                <h3 className="min-w-0 flex-1 text-base font-medium leading-7 sm:text-lg">{t(`items.${key}.question`)}</h3>
                                                <ChevronDown aria-hidden="true" className={styles.chevron} strokeWidth={1.5} />
                                            </summary>
                                            <div className={styles.answer}>
                                                <div className="pb-6 pe-9">
                                                    <p className="max-w-[80ch] text-base leading-8 text-muted-foreground">{t(`items.${key}.answer`)}</p>
                                                    {key === "refunds" && (
                                                        <Link href="/refund-policy" data-wave-link className="mt-4 inline-flex min-h-11 max-w-full items-center gap-3 text-sm text-primary-light hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-light">
                                                            <RollingText text={t("refundLink")} words={locale === "ar"} />
                                                            <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 rtl:-rotate-90" />
                                                        </Link>
                                                    )}
                                                </div>
                                            </div>
                                        </details>
                                    ))}
                                </div>
                            </ScrollReveal>
                        </section>
                    ))}
                </div>
            </div>

            <section aria-labelledby="faq-support-title" className="border-t border-border px-4 py-10 sm:px-8 sm:py-12 lg:px-12">
                <ScrollReveal className="flex min-w-0 flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                    <div>
                        <h2 id="faq-support-title" className="text-2xl font-medium tracking-tight rtl:leading-relaxed rtl:tracking-normal sm:text-3xl">{t("support.title")}</h2>
                        <p className="mt-3 max-w-2xl text-base leading-8 text-muted-foreground">{t("support.description")}</p>
                    </div>
                    <div className="flex max-w-full flex-wrap items-center gap-x-7 gap-y-4">
                        <AnimatedCta href="/contact">{t("support.contact")}</AnimatedCta>
                        <Link href="/marketplace" data-wave-link className="inline-flex min-h-11 items-center gap-3 text-sm text-neutral-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-light">
                            <RollingText text={t("support.explore")} words={locale === "ar"} />
                            <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 rtl:-rotate-90" />
                        </Link>
                    </div>
                </ScrollReveal>
            </section>
        </main>
    );
}
