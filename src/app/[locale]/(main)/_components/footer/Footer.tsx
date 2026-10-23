"use client";

import { useTranslations } from "next-intl";

import LanguageMenu from "../navbar/navbar-language-menu";
import { FooterColumn } from "./footer-components";

export function Footer() {
    const t = useTranslations("footer");

    const footerSections = [
        {
            title: t("categories.product"),
            links: [
                { label: t("links.systems"), href: "/marketplace" },
                { label: t("links.workspaces"), href: "/workspaces" },
            ],
        },
        {
            title: t("categories.developers"),
            links: [
                { label: t("links.developerPortal"), href: "/developer/systems" },
                { label: t("links.docs"), href: "/developer/docs" },
                { label: t("links.quickStart"), href: "/developer/docs/quick-start" },
                { label: t("links.apiReference"), href: "/developer/docs/endpoints" },
                { label: t("links.statusSandbox"), href: "/developer/docs/endpoints/health" },
            ],
        },
        {
            title: t("categories.company"),
            links: [
                { label: t("links.about"), href: "/about" },
                { label: t("links.support"), href: "/contact" },
                { label: t("links.faq"), href: "/faq" },
                { label: t("refundPolicy"), href: "/refund-policy" },
            ],

        },
        {
            title: t("categories.social"),
            links: [
                {
                    label: "Instagram",
                    href: "https://instagram.com/graphoodhq",
                },
                {
                    label: "WhatsApp",
                    href: "https://wa.me/201021079171",
                },
                {
                    label: "Gmail",
                    href: "https://mail.google.com/mail/?view=cm&fs=1&to=contact@graphood.com",
                },
            ]
        }
    ];

    const date = new Date()
    const year = date.getFullYear()

    return (
        <footer className="mt-20 w-full min-w-0 px-4 pt-16 pb-6 text-white sm:px-6 sm:pt-24 sm:pb-8">
            <div className="grid w-full grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:flex lg:items-start lg:justify-between">
                {footerSections.map((section) => (
                    <FooterColumn
                        key={section.title}
                        title={section.title}
                        links={section.links}
                    />
                ))}
            </div>

            <div className="flex items-center justify-between gap-3 pt-12 text-xs text-white/60 sm:gap-6 sm:pt-24 sm:text-sm lg:pt-30">
                <p className="min-w-0 flex-1 leading-5">© {year} <bdi dir="ltr">Graphood.</bdi> {t("rights")}</p>
                <div className="shrink-0">
                    <LanguageMenu showLabel side="top" />
                </div>
            </div>
            <div className="mt-6 overflow-x-clip [container-type:inline-size] sm:mt-8">
                <p dir="ltr" className="whitespace-nowrap text-start font-sans text-[clamp(2rem,20cqw,12rem)] font-extrabold leading-none tracking-[-0.055em]">Graphood</p>
            </div>
        </footer>
    );
}

export default Footer;
