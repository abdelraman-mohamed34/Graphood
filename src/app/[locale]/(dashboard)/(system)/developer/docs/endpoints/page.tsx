"use client";

import { ArrowUpRight, Braces, Database, FileCode2, HeartPulse, Layers3, Users } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { InlineCode } from "@/shared/_components/inline-code";

export default function EndpointsPage() {
    const t = useTranslations("EndpointsPage");

    const methods = [
        { icon: HeartPulse, method: "getApiInfo()", path: "GET /", returns: "ApiInfo", description: t("methods.apiInfo"), href: "/developer/docs/quick-start#render" },
        { icon: HeartPulse, method: "getHealth()", path: "GET /health", returns: "Health", description: t("methods.health"), href: "/developer/docs/errors" },
        { icon: Braces, method: "getContext()", path: "GET /me", returns: "DeveloperContext", description: t("methods.context"), href: "/developer/docs/authentication" },
        { icon: Database, method: "getTenant()", path: "GET /tenant", returns: "Tenant", description: t("methods.tenant"), href: "/developer/docs/quick-start#render" },
        { icon: Users, method: "listMemberships()", path: "GET /memberships", returns: "Membership[]", description: t("methods.memberships"), href: "/developer/docs/quick-start#render" },
        { icon: Database, method: "getSubscription()", path: "GET /subscription", returns: "SubscriptionResult", description: t("methods.subscription"), href: "/developer/docs/quick-start#render" },
        { icon: FileCode2, method: "getSystemPages()", path: "GET /system/pages", returns: "SystemPages", description: t("methods.systemPages"), href: "/developer/docs/quick-start#editor" },
        { icon: FileCode2, method: "setSystemPages(pages)", path: "PUT /system/pages", returns: "SystemPages", description: t("methods.setSystemPages"), href: "/developer/docs/quick-start#editor" },
        { icon: Layers3, method: "getEditorConfig()", path: "GET /system/editor-config", returns: "EditorConfig", description: t("methods.editorConfig"), href: "/developer/docs/quick-start#editor" },
        { icon: Layers3, method: "setEditorConfig(config)", path: "PUT /system/editor-config", returns: "EditorConfig", description: t("methods.setEditorConfig"), href: "/developer/docs/quick-start#editor" },
        { icon: Layers3, method: "getEditorBundle()", path: "GET /system/editor-bundle", returns: "EditorBundleResult", description: t("methods.editorBundle"), href: "/developer/docs/quick-start#build" },
        { icon: Layers3, method: "uploadEditorBundle(input)", path: "POST /system/editor-bundle", returns: "EditorBundleRuntime", description: t("methods.uploadBundle"), href: "/developer/docs/quick-start#build" },
    ];

    return (
        <div className="w-full max-w-6xl space-y-10 py-6 sm:space-y-12 sm:py-10">
            <header className="max-w-3xl space-y-5">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-primary">
                    <span className="size-1.5 rounded-full bg-primary" />
                    {t("title")}
                </div>
                <h1 className="text-4xl font-medium leading-[1.05] tracking-[-0.055em] sm:text-6xl">{t("title")}</h1>
                <p className="text-base leading-7 text-muted-foreground sm:text-lg">{t("description")}</p>
            </header>

            <div className="flex flex-wrap items-center gap-3 border border-primary/20 bg-primary/5 p-4 text-sm leading-6 text-muted-foreground">
                <Braces className="size-4 shrink-0 text-primary" />
                <span>{t("ui.clientNote")}</span>
                <InlineCode>@graphood/sdk</InlineCode>
            </div>

            <section className="overflow-hidden border border-border">
                <div className="hidden grid-cols-[minmax(15rem,1.2fr)_minmax(12rem,1fr)_minmax(9rem,.7fr)_minmax(15rem,1.4fr)_auto] gap-4 border-b border-border bg-card px-5 py-4 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground lg:grid">
                    <span>{t("table.headers.method")}</span>
                    <span>{t("table.headers.path")}</span>
                    <span>{t("table.headers.returns")}</span>
                    <span>{t("table.headers.description")}</span>
                    <span />
                </div>
                <div className="divide-y divide-border">
                    {methods.map(({ icon: Icon, method, path, returns, description, href }) => (
                        <div key={method} className="grid gap-4 bg-background p-5 transition-colors hover:bg-card lg:grid-cols-[minmax(15rem,1.2fr)_minmax(12rem,1fr)_minmax(9rem,.7fr)_minmax(15rem,1.4fr)_auto] lg:items-center">
                            <div className="flex items-center gap-3">
                                <Icon className="size-4 shrink-0 text-primary" />
                                <InlineCode>{method}</InlineCode>
                            </div>
                            <div className="text-xs text-muted-foreground"><span className="mb-1 block text-[10px] uppercase tracking-[0.12em] lg:hidden">{t("table.headers.path")}</span><InlineCode color="success">{path}</InlineCode></div>
                            <div className="text-xs text-muted-foreground"><span className="mb-1 block text-[10px] uppercase tracking-[0.12em] lg:hidden">{t("table.headers.returns")}</span><InlineCode>{returns}</InlineCode></div>
                            <p className="text-sm leading-6 text-muted-foreground"><span className="mb-1 block text-[10px] uppercase tracking-[0.12em] lg:hidden">{t("table.headers.description")}</span>{description}</p>
                            <Link href={href} className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
                                {t("table.headers.action")} <ArrowUpRight className="size-4" />
                            </Link>
                        </div>
                    ))}
                </div>
            </section>

            <section className="grid gap-4 border-t border-border pt-8 sm:grid-cols-2">
                <div className="border border-border bg-card p-5 sm:p-6">
                    <h2 className="font-medium">{t("ui.serverTitle")}</h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("ui.serverDescription")}</p>
                </div>
                <div className="border border-border bg-card p-5 sm:p-6">
                    <h2 className="font-medium">{t("ui.systemTitle")}</h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("ui.systemDescription")}</p>
                </div>
            </section>
        </div>
    );
}
