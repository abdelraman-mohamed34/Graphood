"use client";

import Image from "next/image";

import { Link } from "@/i18n/navigation";
import RollingText from "@/shared/_components/rolling-text";
import { IconBrandInstagram } from "@tabler/icons-react";
import { ArrowUpRight, Mail, MessageCircle } from "lucide-react";
import { useLocale } from "next-intl";

export interface SocialLink {
    label: string;
    href: string;
    icon: "instagram" | "whatsapp" | "gmail";
}

interface FooterBrandProps {
    description: string;
}

const DEFAULT_SOCIAL_LINKS: SocialLink[] = [
    {
        label: "Instagram",
        href: "https://instagram.com/graphoodhq",
        icon: "instagram",
    },
    {
        label: "WhatsApp",
        href: "https://wa.me/201021079171",
        icon: "whatsapp",
    },
    {
        label: "Gmail",
        href: "https://mail.google.com/mail/?view=cm&fs=1&to=contact@graphood.com",
        icon: "gmail",
    },
];

function SocialIcon({ icon }: { icon: SocialLink["icon"] }) {
    if (icon === "instagram") {
        return <IconBrandInstagram className="size-4" />;
    }

    if (icon === "whatsapp") {
        return <MessageCircle className="size-4" />;
    }

    return <Mail className="size-4" />;
}

export function FooterBrand({ description }: FooterBrandProps) {
    return (
        <div className="space-y-5">
            <Link href="/" className="inline-flex items-center gap-3" aria-label="Graphood home">
                <Image src="/images/branding/icon.png" alt="" width={40} height={40} className="size-6 object-cover" />
                <span className="text-xl font-bold tracking-tight text-white">Graphood</span>
            </Link>

            <p className="max-w-sm text-sm leading-6 text-white/60">
                {description}
            </p>

            <div className="flex items-center gap-2">
                {DEFAULT_SOCIAL_LINKS.map((item) => (
                    <a
                        key={item.href}
                        href={item.href}
                        target={item.icon === "gmail" ? "_self" : "_blank"}
                        rel="noreferrer"
                        aria-label={item.label}
                        className="inline-flex size-9 items-center justify-center rounded-md border border-white/15 text-white/60 transition-colors hover:border-white/30 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    >
                        <SocialIcon icon={item.icon} />
                    </a>
                ))}
            </div>
        </div>
    );
}

interface FooterColumnProps {
    title: string;
    links: Array<{ label: string; href: string }>;
}

export function FooterColumn({ title, links }: FooterColumnProps) {
    const locale = useLocale();

    return (
        <nav aria-label={title} className="w-full min-w-0 space-y-8 sm:space-y-12 lg:w-auto lg:max-w-[24%]">
            <h2 className="font-mono text-base font-medium uppercase leading-6 tracking-tight text-neutral-400 sm:text-lg rtl:font-sans">
                {title}
            </h2>
            <ul className="space-y-5">
                {links.map((link) => {
                    const isExternal = /^https?:\/\//.test(link.href);
                    const linkClassName = "group inline-flex max-w-full items-center gap-3 text-lg leading-7 tracking-tight text-neutral-100 transition-colors duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none sm:text-xl";

                    return (
                        <li key={`${link.href}-${link.label}`}>
                            {isExternal ? (
                                <a
                                    href={link.href}
                                    target={link.href.startsWith("https://mail.google.com/") ? "_self" : "_blank"}
                                    rel="noopener noreferrer"
                                    data-wave-link
                                    className={linkClassName}
                                >
                                    <RollingText text={link.label} words={locale === "ar"} />
                                    <ArrowUpRight
                                        aria-hidden="true"
                                        strokeWidth={1.8}
                                        className="size-5 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none rtl:-rotate-90 rtl:group-hover:-translate-x-0.5"
                                    />
                                </a>
                            ) : (
                                <Link href={link.href} data-wave-link className={linkClassName}>
                                    <RollingText text={link.label} words={locale === "ar"} />
                                </Link>
                            )}
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
