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
                { label: t("links.changelog"), href: "/developer/docs/changelog" },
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
        <footer className="w-full px-6 pt-16 text-white sm:pt-24 mt-20">
            <div className="grid w-full grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:flex lg:items-start lg:justify-between">
                {footerSections.map((section) => (
                    <FooterColumn
                        key={section.title}
                        title={section.title}
                        links={section.links}
                    />
                ))}
            </div>

            <div className="flex flex-col gap-4 pt-16 text-sm text-white/60 sm:flex-row sm:items-center sm:justify-between sm:pt-24 lg:pt-30">
                <p>© {year} Graphood. {t("rights")}</p>
                <div className="flex items-center gap-4">
                    <LanguageMenu />
                </div>
            </div>
            <p className="text-[clamp(3rem,15vw,12rem)] font-extrabold leading-none tracking-tight">Graphood</p>
        </footer>
    );
}

export default Footer;
