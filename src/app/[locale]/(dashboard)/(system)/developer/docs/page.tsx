"use client";

import {
    Braces,
    Boxes,
    CircleCheck,
    Code2,
    ExternalLink,
    KeyRound,
    Layers3,
    Terminal,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import AnimatedCta from "@/shared/_components/animated-cta";
import { CodeBlock } from "@/shared/_components/code-block";
import { TabbedCodeBlock } from "@/shared/_components/tabbed-code-block";

const paths = [
    { key: "quickStart", href: "/developer/docs/quick-start", icon: Terminal },
    { key: "authentication", href: "/developer/docs/authentication", icon: KeyRound },
    { key: "endpoints", href: "/developer/docs/quick-start#render", icon: Braces },
    { key: "responseFormat", href: "/developer/docs/quick-start#editor", icon: Code2 },
    { key: "errors", href: "/developer/docs/quick-start#build", icon: CircleCheck },
    { key: "changelog", href: "/developer/docs/endpoints", icon: ExternalLink },
] as const;

export default function DeveloperDocsPage() {
    const t = useTranslations("DeveloperDocsPage");

    return (
        <div className="docs-landing-page w-full space-y-12 sm:space-y-16">
            <section className="docs-hero-surface relative overflow-hidden">
                <div className="mx-auto w-full max-w-5xl p-6 sm:p-10 lg:p-14">
                    <div className="relative grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
                    <div className="space-y-6">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 font-mono text-xs text-primary">
                            <span className="size-1.5 rounded-full bg-primary" />
                            {t("welcomeBanner.badge")}
                        </div>
                        <div className="space-y-4">
                            <h1 className="max-w-3xl text-4xl font-medium leading-[1.05] tracking-[-0.055em] text-foreground sm:text-6xl">
                                {t.rich("welcomeBanner.title", {
                                    brand: (chunks) => <span className="text-primary" dir="ltr">{chunks}</span>,
                                })}
                            </h1>
                            <p className="max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                                {t("description")}
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 pt-2">
                            <AnimatedCta href="/developer/docs/quick-start" className="text-sm md:text-base">
                                {t("welcomeBanner.button")}
                            </AnimatedCta>
                            <a
                                href="https://www.npmjs.com/package/@graphood/sdk"
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                            >
                                {t("ui.npmPackage")}
                                <ExternalLink className="size-3.5" />
                            </a>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">{t("ui.installOnce")}</p>
                        <TabbedCodeBlock
                            tabs={[
                                { label: "npm", command: "npm i @graphood/sdk", commandName: "npm", commandNameClassName: "text-primary" },
                                { label: "pnpm", command: "pnpm add @graphood/sdk", commandName: "pnpm", commandNameClassName: "text-primary" },
                                { label: "yarn", command: "yarn add @graphood/sdk", commandName: "yarn", commandNameClassName: "text-primary" },
                            ]}
                        />
                        <p className="text-xs leading-5 text-muted-foreground">{t("ui.runtime")}</p>
                    </div>
                    </div>
                </div>
            </section>

            <div className="mx-auto w-full max-w-5xl space-y-12 py-6 sm:space-y-16 sm:py-10">
                <section className="grid gap-4 md:grid-cols-3">
                {[
                    { icon: Layers3, title: t("scope.platform.title"), description: t("scope.platform.description") },
                    { icon: Boxes, title: t("scope.system.title"), description: t("scope.system.description") },
                    { icon: CircleCheck, title: t("ui.production"), description: t("scope.boundaryNote") },
                ].map(({ icon: Icon, title, description }) => (
                    <article key={title} className="border border-border bg-background p-5 sm:p-6">
                        <Icon className="mb-8 size-5 text-primary" />
                        <h2 className="text-lg font-medium tracking-[-0.03em]">{title}</h2>
                        <p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
                    </article>
                ))}
                </section>

                <section className="grid gap-8 lg:grid-cols-[0.65fr_1.35fr] lg:items-start">
                <div className="space-y-3">
                    <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">{t("ui.firstRequest")}</p>
                    <h2 className="text-3xl font-medium tracking-[-0.05em] sm:text-4xl">{t("ui.typedClient")}</h2>
                    <p className="max-w-md text-sm leading-6 text-muted-foreground">{t("scope.description")}</p>
                </div>
                <CodeBlock
                    language="typescript"
                    className="border-border bg-zinc-950 dark:bg-zinc-950"
                    code={`import { Graphood } from "@graphood/sdk";

const graphood = new Graphood({
  apiKey: process.env.GRAPHOOD_API_KEY!,
  tenantSlug: "your-workspace",
});

const tenant = await graphood.getTenant();
console.log(tenant.name);`}
                />
                </section>

                <section className="space-y-6">
                <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">{t("ui.documentationMap")}</p>
                        <h2 className="mt-2 text-3xl font-medium tracking-[-0.05em]">{t("explore.title")}</h2>
                    </div>
                    <Code2 className="hidden size-6 text-muted-foreground sm:block" />
                </div>
                <div className="grid gap-px overflow-hidden border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
                    {paths.map(({ key, href, icon: Icon }) => (
                        <Link key={href} href={href} className="group flex min-h-44 flex-col justify-between bg-background p-5 transition-colors hover:bg-card sm:p-6">
                            <div className="flex items-start justify-between gap-4">
                                <Icon className="size-5 text-muted-foreground transition-colors group-hover:text-primary" />
                            </div>
                            <div>
                                <h3 className="text-lg font-medium tracking-[-0.03em] transition-colors group-hover:text-primary">{t(`explore.cards.${key}.title`)}</h3>
                                <p className="mt-2 text-sm leading-5 text-muted-foreground">{t(`explore.cards.${key}.description`)}</p>
                            </div>
                        </Link>
                    ))}
                </div>
                </section>
            </div>
        </div>
    );
}
