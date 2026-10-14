"use client";

import { Link } from "@/i18n/navigation";
import RollingText from "@/shared/_components/rolling-text";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

const NAVLINKS = [
    { label: "home", href: "/" },
    { label: "about", href: "/about" },
    { label: "works", href: "/marketplace" },
    { label: "articles", href: "/articles" },
    { label: "playground", href: "/playground" },
] as const;

export default function HomeHeader() {
    const t = useTranslations("home.landing.header");
    const locale = useLocale();
    const { scrollY } = useScroll();
    const prefersReducedMotion = useReducedMotion();
    const [shouldHide, setShouldHide] = useState(false);

    const headerHeight = useTransform(scrollY, [0, 300], ["60svh", "0svh"]);

    useMotionValueEvent(scrollY, "change", (latest) => {
        const previous = scrollY.getPrevious() ?? 0;

        if (latest <= 50) {
            setShouldHide(false);
        } else if (latest > previous) {
            setShouldHide(true);
        } else if (latest < previous) {
            setShouldHide(false);
        }
    });

    const linkClassName = "transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

    return (
        <>
            <motion.nav
                aria-label={t("navigation")}
                inert={shouldHide}
                style={{ pointerEvents: shouldHide ? "none" : "auto" }}
                initial={prefersReducedMotion ? false : { y: "-100%", opacity: 0 }}
                animate={{ y: shouldHide ? "-100%" : "0%", opacity: shouldHide ? 0 : 1 }}
                transition={{
                    duration: prefersReducedMotion ? 0 : shouldHide ? 0.2 : 0.7,
                    ease: "easeInOut",
                }}
                className={`fixed inset-x-0 top-0 z-[60] grid w-full grid-cols-[1fr_auto] items-center gap-y-6 p-4 md:text-[20px] text-base leading-[1.2] tracking-[-0.04em] text-[#e6e6e6] md:grid-cols-[1fr_auto_1fr] ${locale === "ar" ? "font-arabic" : "font-sans"}`}
            >
                <Link href="/" className={`${linkClassName} w-fit md:text-4xl text-3xl font-medium leading-none tracking-[-0.06em]`}>
                    Graphood
                </Link>
                <ul className="col-span-2 row-start-2 flex flex-wrap items-center text-lg justify-center gap-x-3 gap-y-3 md:col-span-1 md:col-start-2 md:row-start-1">
                    {NAVLINKS.map(({ label, href }) => (
                        <li key={label}>
                            <Link href={href} data-wave-link className={linkClassName}>
                                <RollingText text={t(label)} words={locale === "ar"} />
                            </Link>
                        </li>
                    ))}
                </ul>
                <Link href="/contact" data-wave-link className={`${linkClassName} col-start-2 row-start-1 text-lg justify-self-end md:col-start-3`}>
                    <RollingText text={t("contact")} words={locale === "ar"} />
                </Link>
            </motion.nav>

            <motion.header
                style={{ height: headerHeight }}
                initial={prefersReducedMotion ? false : { y: "-100%" }}
                animate={{ y: "0%" }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: "easeOut" }}
                className={`pointer-events-none fixed inset-x-0 top-0 z-50 overflow-hidden bg-[#141414] text-[#e6e6e6] ${locale === "ar" ? "font-arabic" : "font-sans"}`}
            >
                <div className="flex h-full flex-col justify-between gap-8 p-4">
                    <div aria-hidden="true" className="h-[106px] shrink-0 md:h-10" />
                    <div className="flex w-full shrink-0 flex-col items-start justify-between gap-5 md:flex-row md:items-end md:gap-8">
                        <h1 className="text-[clamp(36px,5vw,80px)] font-medium leading-[1.1] tracking-[-0.055em] text-white rtl:leading-[1.3] rtl:tracking-normal">
                            {t.rich("title", {
                                registered: (chunks) => <sup className="text-[0.55em] leading-none">{chunks}</sup>,
                            })}
                        </h1>
                        <p className={`shrink-0 text-sm font-bold leading-none uppercase md:text-[20px] ${locale === "ar" ? "font-arabic" : "font-mono tracking-[-0.06em]"}`}>
                            {t("scrollDown")}
                        </p>
                    </div>
                </div>
            </motion.header>
        </>
    );
}
