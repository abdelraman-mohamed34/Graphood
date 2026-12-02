"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import MarketingNavbar from "@/shared/_components/marketing-navbar";
import styles from "./home-header.module.css";

export default function HomeHeader() {
    const t = useTranslations("home.landing.header");
    const locale = useLocale();
    const { scrollY } = useScroll();

    const headerHeight = useTransform(scrollY, [0, 300], ["60svh", "0svh"]);

    return (
        <>
            <MarketingNavbar fixed hideOnScroll />

            <motion.header
                style={{ height: headerHeight }}
                initial={false}
                className={`pointer-events-none fixed inset-x-0 top-0 z-50 overflow-hidden bg-[#141414] text-[#e6e6e6] ${locale === "ar" ? "font-arabic" : "font-sans"}`}
            >
                <div className="absolute inset-x-0 bottom-0 flex h-[60svh] flex-col justify-between gap-8 p-4">
                    <div aria-hidden="true" className="h-[106px] shrink-0 md:h-10" />
                    <div className="flex w-full shrink-0 flex-col items-start justify-between gap-5 md:flex-row md:items-end md:gap-8">
                        <h1 lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={`${styles.headingMask} w-full min-w-0 flex-1 whitespace-nowrap text-[clamp(36px,5vw,80px)] font-medium text-white ${locale === "ar" ? "font-arabic leading-[1.5] tracking-normal" : "font-sans leading-[1.2] tracking-[-0.055em]"}`}>
                            <span className={styles.heading}>{t("title")}</span>
                        </h1>
                        <p className={`${styles.scrollHint} shrink-0 text-sm font-bold leading-none text-primary uppercase md:text-[20px] ${locale === "ar" ? "font-arabic" : "font-mono tracking-[-0.06em]"}`}>
                            {t("scrollDown")}
                        </p>
                    </div>
                </div>
            </motion.header>
        </>
    );
}
