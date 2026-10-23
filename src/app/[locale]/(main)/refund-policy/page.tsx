import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ArrowUpRight, Ban, CalendarClock, FlaskConical, Mail, ReceiptText } from "lucide-react";
import { isAppLocale, publicMetadata } from "@/shared/lib/seo";
import AnimatedCta from "@/shared/_components/animated-cta";
import RollingText from "@/shared/_components/rolling-text";
import ScrollReveal from "@/shared/_components/scroll-reveal";
import styles from "./refund-policy.module.css";
import SectionContents from "@/shared/_components/section-contents";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    if (!isAppLocale(locale)) return {};
    const t = await getTranslations({ locale, namespace: "refundPolicy" });
    return publicMetadata({ locale, path: "/refund-policy", title: t("title"), description: t("subtitle") });
}

export default async function RefundPolicyPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "refundPolicy" });
    const sections = [
        { id: "one-time-purchases", icon: ReceiptText, title: t("oneTimeTitle"), text: t("oneTimePurchase"), badge: t("oneTimeBadge") },
        { id: "monthly-subscriptions", icon: CalendarClock, title: t("monthlyTitle"), text: t("monthlySubscriptions"), badge: t("monthlyBadge") },
        { id: "exclusions", icon: Ban, title: t("exclusionsTitle"), text: t("exclusions"), badge: t("exclusionsBadge") },
        { id: "test-mode", icon: FlaskConical, title: t("testModeTitle"), text: t("testModeClause"), badge: t("testModeBadge") },
        { id: "refund-requests", icon: Mail, title: t("manualTitle"), text: t("manualProcessing"), badge: t("manualBadge") },
    ];

    return (
        <main dir={locale === "ar" ? "rtl" : "ltr"} className={`${styles.page} min-w-0 bg-background text-start text-foreground`}>
            <header className="border-b border-border px-4 py-12 sm:px-8 sm:py-16 lg:px-12">
                <ScrollReveal>
                    <p className="mb-6 text-xs uppercase tracking-[0.12em] text-muted-foreground rtl:tracking-normal">{t("eyebrow")}</p>
                    <h1 className="text-[clamp(2.25rem,5.5vw,4.5rem)] font-medium leading-[1.08] tracking-[-0.045em] rtl:leading-[1.4] rtl:tracking-normal">{t("title")}</h1>
                    <p className="mt-6 text-base leading-8 text-muted-foreground sm:text-lg">{t("subtitle")}</p>
                </ScrollReveal>
            </header>

            <div className={styles.layout}>
                <aside className={styles.sidebar}>
                    <SectionContents title={t("contentsTitle")} items={sections.map(({ id, title }) => ({ id, title }))} />
                </aside>

                <div className="min-w-0">
                    {sections.map(({ id, icon: Icon, title, text, badge }, index) => (
                        <section key={id} id={id} tabIndex={-1} aria-labelledby={`${id}-title`} className="scroll-mt-8 border-b border-border py-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:py-7">
                            <ScrollReveal>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                        <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center border border-border bg-white/[0.025] text-neutral-300">
                                            <Icon strokeWidth={1.5} className="size-[18px]" />
                                        </span>
                                        <h2 id={`${id}-title`} className="text-xl font-medium leading-snug tracking-[-0.015em] sm:text-[22px] rtl:leading-relaxed rtl:tracking-normal">{title}</h2>
                                    </div>
                                    <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                                </div>
                                <p className="mt-4 inline-flex max-w-full rounded-sm border border-border bg-white/[0.035] px-2.5 py-1 text-xs font-medium leading-6 text-neutral-200">{badge}</p>
                                <p className="mt-3 text-base leading-7 text-muted-foreground">{text}</p>

                                {id === "refund-requests" && (
                                    <div className="mt-4">
                                        <p className="text-sm leading-7 text-muted-foreground">{t("requestHint")}</p>
                                        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                                            <AnimatedCta href="/contact" className="min-h-11 rounded-sm md:text-base">{t("contactSupport")}</AnimatedCta>
                                            <a href="mailto:support@graphood.com" data-wave-link className="inline-flex min-h-11 max-w-full items-center gap-3 text-sm text-neutral-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                                                <RollingText text={t("emailSupport")} words={locale === "ar"} />
                                                <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 rtl:-rotate-90" />
                                            </a>
                                        </div>
                                    </div>
                                )}
                            </ScrollReveal>
                        </section>
                    ))}
                </div>
            </div>
        </main>
    );
}
