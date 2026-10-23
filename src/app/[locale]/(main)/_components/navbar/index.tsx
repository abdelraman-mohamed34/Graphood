"use client";

import { BookOpen, Menu, Store } from "lucide-react";
import NavbarLogo from "./navbar-logo";
import LanguageMenu from "./navbar-language-menu";
import UserMenu from "./navbar-user-menu";
import { useSystemNavigation } from "@/shared/_components/system-navigation-provider";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import styles from "./navbar.module.css";


export default function Navbar() {
    const systemNavigation = useSystemNavigation();
    const t = useTranslations("systemSidebar");
    const isMarketplace = usePathname() === "/marketplace";

    return (
        <header
            className={`${styles.neutral} flex min-h-16 w-full min-w-0 flex-row flex-nowrap items-center justify-between gap-2 border-b border-border bg-[#141414] px-3 py-2 text-white sm:gap-x-3 sm:px-4 md:h-16 md:px-8 md:py-0 lg:px-12`}
        >
            <div className="flex min-w-0 items-center gap-2 md:gap-3">
                {systemNavigation?.available && (
                    <button
                        type="button"
                        onClick={systemNavigation.toggle}
                        className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/20 md:hidden"
                        aria-label={t("open_navigation")}
                        aria-expanded={systemNavigation.open}
                    >
                        <Menu className="h-5 w-5" />
                    </button>
                )}
                <NavbarLogo />
            </div>
            <div className="flex shrink-0 items-center gap-1 text-sm font-medium text-neutral-300 sm:gap-2 md:gap-3">
                <nav aria-label={t("primary_navigation")} className="flex items-center gap-1">
                    <Link href="/marketplace" aria-current={isMarketplace ? "page" : undefined} className={`${isMarketplace ? "hidden sm:flex" : "flex"} min-h-11 min-w-11 items-center justify-center gap-2 p-2 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3`} aria-label={t("marketplace")}>
                        <Store className="size-4" aria-hidden="true" />
                        <span className="hidden md:inline">{t("marketplace")}</span>
                    </Link>
                    <Link href="/developer/docs" className="flex min-h-11 min-w-11 items-center justify-center gap-2 p-2 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3" aria-label={t("docs")}>
                        <BookOpen className="size-4" aria-hidden="true" />
                        <span className="hidden md:inline">{t("docs")}</span>
                    </Link>
                </nav>
                <LanguageMenu />
                <div className="h-5 w-px shrink-0 bg-border" />
                <UserMenu />
            </div>
        </header>
    );
}
