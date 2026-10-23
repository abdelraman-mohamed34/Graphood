"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "framer-motion";
import { Menu, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog } from "radix-ui";
import { Link } from "@/i18n/navigation";
import RollingText from "@/shared/_components/rolling-text";
import styles from "./marketing-navbar.module.css";

const NAVLINKS = [
    { label: "home", href: "/" },
    { label: "about", href: "/about" },
    { label: "works", href: "/marketplace" },
    { label: "developerDocs", href: "/developer/docs" },
    { label: "workspaces", href: "/workspaces" },
] as const;

export default function MarketingNavbar({ fixed = false, hideOnScroll = false }: { fixed?: boolean; hideOnScroll?: boolean }) {
    const t = useTranslations("home.landing.header");
    const locale = useLocale();
    const { scrollY } = useScroll();
    const prefersReducedMotion = useReducedMotion();
    const [shouldHide, setShouldHide] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const isHidden = shouldHide && !menuOpen;

    useEffect(() => {
        const desktop = window.matchMedia("(min-width: 1024px)");
        const closeOnDesktop = () => {
            if (desktop.matches) setMenuOpen(false);
        };
        desktop.addEventListener("change", closeOnDesktop);
        return () => desktop.removeEventListener("change", closeOnDesktop);
    }, []);

    useMotionValueEvent(scrollY, "change", (latest) => {
        if (!hideOnScroll) return;
        const previous = scrollY.getPrevious() ?? 0;
        if (latest <= 50) setShouldHide(false);
        else if (latest > previous) setShouldHide(true);
        else if (latest < previous) setShouldHide(false);
    });

    const linkClassName = "transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-light";

    return (
        <Dialog.Root open={menuOpen} onOpenChange={(open) => {
            setMenuOpen(open);
            setShouldHide(false);
        }}>
            <motion.nav
                aria-label={t("navigation")}
                inert={isHidden}
                style={{ pointerEvents: isHidden ? "none" : "auto" }}
                initial={false}
                animate={{ y: isHidden ? "-100%" : "0%", opacity: isHidden ? 0 : 1 }}
                transition={{
                    duration: prefersReducedMotion ? 0 : isHidden ? 0.2 : 0.4,
                    ease: [0.22, 1, 0.36, 1],
                }}
                className={fixed ? "fixed inset-x-0 top-0 z-[60] w-full" : "relative z-10 w-full shrink-0"}
            >
                <div className={`${styles.navigation} grid w-full grid-cols-[1fr_auto] items-center gap-4 p-4 text-base leading-[1.2] tracking-[-0.04em] text-[#e6e6e6] lg:grid-cols-[1fr_auto_1fr] lg:text-[20px] ${locale === "ar" ? "font-arabic" : "font-sans"}`}>
                    <Link href="/" className={`${linkClassName} w-fit md:text-4xl text-3xl font-medium leading-none tracking-[-0.06em]`}>
                        Graphood
                    </Link>
                    <ul className="hidden items-center justify-center gap-3 whitespace-nowrap text-lg lg:flex">
                        {NAVLINKS.map(({ label, href }) => (
                            <li key={label}>
                                <Link href={href} data-wave-link className={linkClassName}>
                                    <RollingText text={t(label)} words={locale === "ar"} />
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <Link href="/contact" data-wave-link className={`${linkClassName} hidden justify-self-end text-lg lg:block`}>
                        <RollingText text={t("contact")} words={locale === "ar"} />
                    </Link>
                    <Dialog.Trigger asChild>
                        <button type="button" aria-label={t("openMenu")} className={`${linkClassName} flex size-11 items-center justify-center justify-self-end rounded-md border border-white/20 bg-white/5 hover:bg-white/10 lg:hidden`}>
                            <Menu className="size-6" aria-hidden="true" />
                        </button>
                    </Dialog.Trigger>
                </div>
            </motion.nav>
            <Dialog.Portal>
                <Dialog.Overlay className={styles.overlay} />
                <Dialog.Content
                    aria-describedby={undefined}
                    dir={locale === "ar" ? "rtl" : "ltr"}
                    className={`${styles.drawer} ${locale === "ar" ? "font-arabic" : "font-sans"}`}
                >
                    <div className="flex items-center justify-between gap-4 border-b border-white/15 pb-6">
                        <Dialog.Title className="sr-only">{t("navigation")}</Dialog.Title>
                        <Link href="/" onClick={() => setMenuOpen(false)} className={`${linkClassName} text-3xl font-medium tracking-[-0.06em]`}>
                            Graphood
                        </Link>
                        <Dialog.Close asChild>
                            <button type="button" aria-label={t("closeMenu")} className={`${linkClassName} flex size-11 shrink-0 items-center justify-center rounded-md border border-white/20 hover:bg-white/10`}>
                                <X className="size-6" aria-hidden="true" />
                            </button>
                        </Dialog.Close>
                    </div>
                    <nav aria-label={t("navigation")} className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto overscroll-contain pt-6">
                        <ul className="flex flex-col gap-2">
                            {NAVLINKS.map(({ label, href }) => (
                                <li key={label}>
                                    <Link href={href} onClick={() => setMenuOpen(false)} className={`${linkClassName} block rounded-md px-3 py-3 text-2xl hover:bg-white/5`}>
                                        {t(label)}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <Link href="/contact" onClick={() => setMenuOpen(false)} className={`${linkClassName} mt-auto block rounded-md border border-white/25 px-4 py-4 text-center text-lg hover:bg-white/10`}>
                            {t("contact")}
                        </Link>
                    </nav>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
