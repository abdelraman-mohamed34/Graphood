"use client";

import Image from "next/image";
import { memo, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Layers, Share2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { getPathname, Link } from "@/i18n/navigation";
import type { MarketplaceSystem } from "@/shared/lib/supabase/services/systems/get-marketplace-systems.service";

export default memo(function SystemCard({ system }: { system: MarketplaceSystem }) {
    const t = useTranslations("marketplace");
    const locale = useLocale();
    const [copied, setCopied] = useState(false);
    const [imageFailed, setImageFailed] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const href = `/marketplace/systems/${system.id}`;

    useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

    const share = async () => {
        const url = new URL(getPathname({ locale, href }), window.location.origin).href;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(url);
            } else {
                const activeElement = document.activeElement;
                const field = document.createElement("textarea");
                field.value = url;
                field.style.cssText = "position:fixed;opacity:0;pointer-events:none";
                document.body.appendChild(field);
                try {
                    field.select();
                    if (!document.execCommand("copy")) throw new Error("Copy unavailable");
                } finally {
                    field.remove();
                    if (activeElement instanceof HTMLElement) activeElement.focus({ preventScroll: true });
                }
            }
            setCopied(true);
            toast.success(t("card.shareSuccess"));
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => setCopied(false), 2200);
        } catch { toast.error(t("card.shareError")); }
    };

    return (
        <article className="group relative flex min-w-0 flex-col border-b border-border pb-5">
            <Link href={href} aria-label={system.name} className="relative block aspect-[16/10] overflow-hidden bg-[#202020] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                {system.image_url && !imageFailed ? (
                    <Image src={system.image_url} alt={`${system.name} — ${t("card.imageAlt")}`} fill sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, (max-width: 1440px) 33vw, 432px" onError={() => setImageFailed(true)} className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100" />
                ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 border border-border bg-[radial-gradient(ellipse_at_center,#303030,#191919)] px-5 text-center text-muted-foreground">
                        <Layers aria-hidden="true" className="size-10" strokeWidth={1} />
                        <span className="text-xs">{t("card.imageFallback")}</span>
                    </div>
                )}
                <span aria-hidden="true" className="absolute end-3 top-3 flex size-9 items-center justify-center bg-[#141414]/80 text-white"><ArrowUpRight className="size-5 rtl:-rotate-90" /></span>
            </Link>

            <div className="mt-5 flex flex-1 flex-col gap-3">
                <div className="flex min-w-0 items-start justify-between gap-3">
                    <h3 className="min-w-0 break-words text-xl font-medium leading-7 tracking-tight rtl:tracking-normal">
                        <Link href={href} className="hover:text-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{system.name}</Link>
                    </h3>
                    <button type="button" onClick={() => void share()} aria-label={t("card.share", { name: system.name })} className="-mt-2 flex size-11 shrink-0 items-center justify-center text-muted-foreground hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                        {copied ? <Check aria-hidden="true" className="size-4" /> : <Share2 aria-hidden="true" className="size-4" />}
                    </button>
                </div>
                {system.description && <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">{system.description}</p>}
                {system.tags.length > 0 && <ul className="flex flex-wrap gap-2 text-xs text-muted-foreground">{system.tags.slice(0, 3).map((tag) => <li key={tag.id} className="border border-border px-2 py-1">{locale === "ar" ? tag.name_ar : tag.name_en}</li>)}</ul>}
                <div className="mt-auto flex min-w-0 items-center justify-between gap-3 pt-3">
                    <p className="min-w-0 truncate text-xs text-muted-foreground"><bdi>{system.profiles?.display_name || "Graphood"}</bdi></p>
                    <Link href={href} className="inline-flex min-h-11 shrink-0 items-center gap-2 text-sm text-white transition-colors hover:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{t("card.viewDetails")}<ArrowUpRight aria-hidden="true" className="size-4 rtl:-rotate-90" /></Link>
                </div>
            </div>
        </article>
    );
});
