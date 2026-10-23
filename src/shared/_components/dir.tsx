"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Link, usePathname } from "@/i18n/navigation";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

function isId(segment: string): boolean {
    const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
    const numericRegex = /^\d+$/;
    const opaqueIdRegex = /^[a-zA-Z0-9_-]{20,}$/;

    return uuidRegex.test(segment)
        || (numericRegex.test(segment) && segment.length > 5)
        || opaqueIdRegex.test(segment);
}

function decodeSegment(segment: string): string {
    try {
        return decodeURIComponent(segment);
    } catch {
        return segment;
    }
}

function formatLabel(segment: string): string {
    return decodeSegment(segment)
        .split(/[-_\s]+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1))
        .join(" ");
}

const DEFAULT_UNROUTABLE_SEGMENTS = ["system", "developer"];
const linkClassName = "inline-flex min-h-11 min-w-0 items-center break-words text-[#b3b3b3] [overflow-wrap:anywhere] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none";

interface DirProps {
    customLabels?: Record<string, string>;
    unroutableSegments?: readonly string[];
}

export function Dir({
    customLabels = {},
    unroutableSegments = DEFAULT_UNROUTABLE_SEGMENTS,
}: DirProps) {
    const pathname = usePathname();
    const locale = useLocale();
    const t = useTranslations("breadcrumbs");
    const segments = pathname.split("/").filter(Boolean);
    const unroutable = new Set(unroutableSegments);

    return (
        <Breadcrumb dir={locale === "ar" ? "rtl" : "ltr"} aria-label={t("navigation")} className="w-full min-w-0 border-b border-[#383838] bg-[#141414] px-4 py-1 text-[#b3b3b3] md:px-8 lg:px-12">
            <BreadcrumbList className="min-h-11 gap-x-2 gap-y-0 text-start text-xs text-[#b3b3b3] sm:gap-x-3 sm:text-sm">
                <BreadcrumbItem className="min-h-11 min-w-0 max-w-full">
                    <BreadcrumbLink asChild className={linkClassName}>
                        <Link href="/">{t.has("home") ? t("home") : "Home"}</Link>
                    </BreadcrumbLink>
                </BreadcrumbItem>

                {segments.map((segment, index) => {
                    const href = `/${segments.slice(0, index + 1).join("/")}`;
                    const isLast = index === segments.length - 1;
                    const decodedSegment = decodeSegment(segment);
                    const isUnroutable = unroutable.has(segment) || unroutable.has(decodedSegment);
                    const label = customLabels[segment]
                        ?? customLabels[decodedSegment]
                        ?? (t.has(segment) ? t(segment) : null)
                        ?? (isId(segment)
                            ? (t.has("details") ? t("details") : "Details")
                            : formatLabel(segment));

                    return (
                        <React.Fragment key={href}>
                            <BreadcrumbSeparator className="shrink-0 text-[#737373]">
                                {locale === "ar" ? (
                                    <ChevronLeft className="h-4 w-4" />
                                ) : (
                                    <ChevronRight className="h-4 w-4" />
                                )}
                            </BreadcrumbSeparator>
                            <BreadcrumbItem className="min-h-11 min-w-0 max-w-full">
                                {isLast || isUnroutable ? (
                                    <BreadcrumbPage
                                        className={`min-w-0 break-words [overflow-wrap:anywhere] ${isUnroutable && !isLast
                                            ? "text-[#b3b3b3]"
                                            : "font-medium text-white"}`}
                                    >
                                        <bdi>{label}</bdi>
                                    </BreadcrumbPage>
                                ) : (
                                    <BreadcrumbLink asChild className={linkClassName}>
                                        <Link href={href}><bdi>{label}</bdi></Link>
                                    </BreadcrumbLink>
                                )}
                            </BreadcrumbItem>
                        </React.Fragment>
                    );
                })}
            </BreadcrumbList>
        </Breadcrumb>
    );
}
