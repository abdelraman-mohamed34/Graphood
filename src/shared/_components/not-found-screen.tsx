import { ArrowUpRight } from "lucide-react";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/shared/lib/seo";
import MarketingNavbar from "./marketing-navbar";
import RollingText from "./rolling-text";
import styles from "./not-found-screen.module.css";

export default async function NotFoundScreen({ locale }: { locale: AppLocale }) {
    const [t, navigation] = await Promise.all([
        getTranslations({ locale, namespace: "NotFoundPage" }),
        getTranslations({ locale, namespace: "home.landing" }),
    ]);

    return (
        <NextIntlClientProvider locale={locale} messages={{ home: { landing: { header: navigation.raw("header") } } }}>
            <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={`${styles.page} ${locale === "ar" ? "font-arabic" : "font-sans"}`}>
                <div aria-hidden="true" className={styles.backgroundTexture} />
                <MarketingNavbar />
                <main className={styles.content} aria-labelledby="not-found-title">
                    <div className={styles.codeRow}>
                        <p dir="ltr" className={styles.code}>404</p>
                    </div>
                    <div className={styles.messageRow}>
                        <div className={styles.message}>
                            <h1 id="not-found-title" className={styles.title}>{t("title")}</h1>
                            <p className={styles.description}>{t("description")}</p>
                            <Link href="/" data-wave-link className={`${styles.recovery} inline-flex min-h-11 items-center gap-3 text-base text-neutral-200 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-light`}>
                                <RollingText text={t("goHome")} words={locale === "ar"} />
                                <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 rtl:-rotate-90" />
                            </Link>
                        </div>
                    </div>
                </main>
            </div>
        </NextIntlClientProvider>
    );
}
