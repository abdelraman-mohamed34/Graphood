"use client";

import { Check, ChevronDown, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLocaleSwitcher } from "./hooks/use-locale-switcher";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import styles from "./navbar.module.css";

interface LanguageMenuProps {
    showLabel?: boolean;
    side?: "top" | "bottom";
}

const languages = [
    { locale: "en", label: "English", font: "font-sans" },
    { locale: "ar", label: "العربية", font: "font-arabic" },
] as const;

export default function LanguageMenu({ showLabel = false, side = "bottom" }: LanguageMenuProps) {
    const { locale, changeLocale, isChangingLocale } = useLocaleSwitcher();
    const t = useTranslations("header");

    return (
        <DropdownMenu dir={locale === "ar" ? "rtl" : "ltr"}>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={t("changeLanguage")}
                    aria-busy={isChangingLocale || undefined}
                    disabled={isChangingLocale}
                    className="group flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 border-0 bg-transparent px-0 text-neutral-300 transition-colors hover:bg-transparent hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-wait disabled:opacity-50 data-[state=open]:text-white motion-reduce:transition-none sm:border sm:border-white/20 sm:bg-[#191919] sm:px-3 sm:hover:border-white/50 sm:hover:bg-[#252525] sm:data-[state=open]:border-white/50"
                >
                    <Globe aria-hidden="true" className="size-4 shrink-0" />
                    <span className={`${showLabel ? "inline" : "hidden sm:inline"} whitespace-nowrap text-sm font-medium ${locale === "ar" ? "font-arabic" : "font-sans"}`} lang={locale}>
                        {locale === "ar" ? "العربية" : "English"}
                    </span>
                    <ChevronDown aria-hidden="true" className={`${showLabel ? "block" : "hidden sm:block"} size-3.5 shrink-0 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none`} />
                </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
                align={locale === "ar" ? "start" : "end"}
                side={side}
                sideOffset={8}
                className={`${styles.languageMenu} w-44 min-w-44 rounded-none border border-white/20 p-1 shadow-lg ring-0 motion-reduce:animate-none max-sm:duration-0 max-sm:data-open:animate-none max-sm:data-closed:animate-none`}
            >
                {languages.map((language) => (
                    <DropdownMenuItem
                        key={language.locale}
                        onClick={() => changeLocale(language.locale)}
                        disabled={isChangingLocale}
                        className={`flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-none px-3 py-2 ${locale === language.locale ? "bg-white/5" : ""}`}
                    >
                        <span lang={language.locale} dir={language.locale === "ar" ? "rtl" : "ltr"} className={language.font}>{language.label}</span>
                        {locale === language.locale && <Check aria-hidden="true" className="size-4 text-primary" />}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
