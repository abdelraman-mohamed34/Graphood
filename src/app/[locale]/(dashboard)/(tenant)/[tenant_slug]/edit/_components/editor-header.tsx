"use client";

import { IconButton, usePuck } from "@puckeditor/core";
import { ChevronDown, PanelLeft, PanelRight, Redo2, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

type EditorHeaderProps = {
    actions: ReactNode;
    currentPath: string;
    pages: Array<{ path: string; published_at: string | null }>;
    isLoadingPages: boolean;
    hasPagesError: boolean;
    bundleLoadFailed: boolean;
    onPageSwitch: (path: string) => void;
};

export function EditorHeader({
    actions,
    currentPath,
    pages,
    isLoadingPages,
    hasPagesError,
    bundleLoadFailed,
    onPageSwitch,
}: EditorHeaderProps) {
    const { appState, dispatch, history } = usePuck();
    const t = useTranslations("dashboard.siteEditor");
    const locale = useLocale();
    const pageStatus = isLoadingPages
        ? t("loadingPages")
        : hasPagesError
            ? t("pagesError")
            : pages.length === 0
                ? t("noPages")
                : null;

    const toggleSidebar = (side: "left" | "right") => {
        const key = side === "left" ? "leftSideBarVisible" : "rightSideBarVisible";
        const oppositeKey = side === "left" ? "rightSideBarVisible" : "leftSideBarVisible";
        dispatch({
            type: "setUi",
            ui: {
                [key]: !appState.ui[key],
                ...(!window.matchMedia("(min-width: 638px)").matches
                    ? { [oppositeKey]: false }
                    : {}),
            },
        });
    };

    return (
        <header
            style={{ gridArea: "header" }}
            className="border-b border-[var(--puck-color-border)] bg-[var(--puck-color-surface)] text-[var(--puck-color-text)]"
            dir={locale === "ar" ? "rtl" : "ltr"}
        >
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <div className="flex items-center gap-1">
                    <IconButton title={t("toggleComponents")} onClick={() => toggleSidebar("left")}>
                        <PanelLeft size={20} aria-hidden="true" />
                    </IconButton>
                    <IconButton title={t("toggleFields")} onClick={() => toggleSidebar("right")}>
                        <PanelRight size={20} aria-hidden="true" />
                    </IconButton>
                </div>

                <label className="order-last flex w-full min-w-0 items-center justify-center gap-2 sm:order-none sm:w-auto">
                    <span className="text-sm font-semibold">{t("page")}</span>
                    <span className="relative min-w-0">
                        <select
                            aria-label={t("selectPage")}
                            value={currentPath}
                            disabled={isLoadingPages || hasPagesError || pages.length === 0}
                            onChange={(event) => onPageSwitch(event.target.value)}
                            className="h-9 max-w-[min(55vw,16rem)] cursor-pointer appearance-none rounded-md border border-[var(--puck-color-border)] bg-[var(--puck-color-surface)] py-1 pe-8 ps-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {!pages.some((page) => page.path === currentPath) && (
                                <option value={currentPath}>{currentPath}</option>
                            )}
                            {pages.map((page) => (
                                <option key={page.path} value={page.path}>
                                    {page.path}{page.published_at ? ` — ${t("published")}` : ""}
                                </option>
                            ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute end-2 top-1/2 size-4 -translate-y-1/2" aria-hidden="true" />
                    </span>
                </label>

                <div className="flex items-center justify-end gap-2">
                    <IconButton title={t("undo")} disabled={!history.hasPast} onClick={history.back}>
                        <Undo2 size={20} aria-hidden="true" />
                    </IconButton>
                    <IconButton title={t("redo")} disabled={!history.hasFuture} onClick={history.forward}>
                        <Redo2 size={20} aria-hidden="true" />
                    </IconButton>
                    {actions}
                </div>
            </div>
            {pageStatus && <p role="status" className="px-4 pb-2 text-center text-xs">{pageStatus}</p>}
            {bundleLoadFailed && (
                <p role="status" className="bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
                    {t("bundleFallback")}
                </p>
            )}
        </header>
    );
}
