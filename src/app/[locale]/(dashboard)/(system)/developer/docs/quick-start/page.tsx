"use client";

import { ArrowDown, ArrowUpRight, Check, Code2, Layers3, Server } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { CodeBlock } from "@/shared/_components/code-block";
import { TabbedCodeBlock } from "@/shared/_components/tabbed-code-block";

export default function QuickStartPage() {
    const t = useTranslations("QuickStartPage");

    return (
        <div className="w-full max-w-5xl space-y-12 py-6 sm:space-y-16 sm:py-10">
            <header className="max-w-3xl space-y-5">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-primary">
                    <span className="size-1.5 rounded-full bg-primary" />
                    {t("title")}
                </div>
                <h1 className="text-4xl font-medium leading-[1.05] tracking-[-0.055em] sm:text-6xl">{t("title")}</h1>
                <p className="text-base leading-7 text-muted-foreground sm:text-lg">{t("description")}</p>
            </header>

            <section className="grid gap-px overflow-hidden border border-border bg-border md:grid-cols-3">
                {[
                    { icon: Server, title: t("ui.serverTitle"), text: t("ui.serverDescription") },
                    { icon: Code2, title: t("ui.reactTitle"), text: t("ui.reactDescription") },
                    { icon: Layers3, title: t("ui.editorTitle"), text: t("ui.editorDescription") },
                ].map(({ icon: Icon, title, text }) => (
                    <article key={title} className="bg-card p-5 sm:p-6">
                        <Icon className="mb-8 size-5 text-primary" />
                        <h2 className="font-medium">{title}</h2>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
                    </article>
                ))}
            </section>

            <section className="space-y-5">
                <div className="flex items-center gap-3">
                    <span className="grid size-8 place-items-center rounded-full bg-primary font-mono text-sm text-primary-foreground">1</span>
                    <div>
                        <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("cli.title")}</h2>
                        <p className="mt-1 text-sm text-muted-foreground">{t("cli.description")}</p>
                    </div>
                </div>
                <TabbedCodeBlock
                    tabs={[
                        { label: "npm", command: "npm i @graphood/sdk", commandName: "npm", commandNameClassName: "text-primary" },
                        { label: "pnpm", command: "pnpm add @graphood/sdk", commandName: "pnpm", commandNameClassName: "text-primary" },
                        { label: "yarn", command: "yarn add @graphood/sdk", commandName: "yarn", commandNameClassName: "text-primary" },
                    ]}
                />
                <ul className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
                    {[t("prerequisites.item1"), t("ui.node"), t("ui.reactPeer")].map((item) => (
                        <li key={item} className="flex items-start gap-2 border border-border bg-background p-3">
                            <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                            {item}
                        </li>
                    ))}
                </ul>
            </section>

            <section className="space-y-5">
                <div className="flex items-center gap-3">
                    <span className="grid size-8 place-items-center rounded-full bg-primary font-mono text-sm text-primary-foreground">2</span>
                    <div>
                        <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("firstRequest.title")}</h2>
                        <p className="mt-1 text-sm text-muted-foreground">{t("firstRequest.description")}</p>
                    </div>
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
const { subscription, capabilities } = await graphood.getSubscription();

console.log(tenant.name, subscription.plan, capabilities.api);`}
                />
            </section>

            <section id="render" className="grid gap-6 scroll-mt-24">
                <div className="space-y-4 border border-border bg-card p-5 sm:p-7">
                    <div className="flex items-center gap-3">
                        <span className="grid size-8 place-items-center rounded-full bg-primary font-mono text-sm text-primary-foreground">3</span>
                        <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("ui.browserTitle")}</h2>
                    </div>
                    <p className="text-sm leading-6 text-muted-foreground">{t("ui.browserDescription")}</p>
                    <CodeBlock
                        language="typescript"
                        className="border-border bg-zinc-950 dark:bg-zinc-950"
                        code={`import { Graphood } from "@graphood/sdk";

const graphood = new Graphood({
  proxyUrl: "/api/graphood",
});

const tenant = await graphood.getTenant();`}
                    />
                    <p className="text-xs leading-5 text-muted-foreground">{t("ui.browserNote")}</p>
                </div>

                <div className="space-y-4 border border-border bg-card p-5 sm:p-7">
                    <div className="flex items-center gap-3">
                        <span className="grid size-8 place-items-center rounded-full bg-primary font-mono text-sm text-primary-foreground">4</span>
                        <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("ui.renderTitle")}</h2>
                    </div>
                    <p className="text-sm leading-6 text-muted-foreground">{t("ui.renderDescription")}</p>
                    <CodeBlock
                        language="tsx"
                        className="border-border bg-zinc-950 dark:bg-zinc-950"
                        code={`import { Render } from "@graphood/sdk/react";
import type { SiteData } from "@graphood/sdk";
import config from "./graphood.config";

export function PublishedPage({ data }: { data: SiteData }) {
  return <Render config={config} data={data} />;
}`}
                    />
                </div>
            </section>

            <section id="editor" className="space-y-6 scroll-mt-24">
                <div className="max-w-2xl space-y-2">
                    <div className="flex items-center gap-3">
                        <span className="grid size-8 place-items-center rounded-full bg-primary font-mono text-sm text-primary-foreground">5</span>
                        <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("ui.editorTitle")}</h2>
                    </div>
                    <p className="text-sm leading-6 text-muted-foreground">{t("ui.editorDescription")}</p>
                </div>
                <div className="grid gap-px overflow-hidden border border-border bg-border lg:grid-cols-2">
                    <article className="space-y-4 bg-card p-5 sm:p-7">
                        <div className="flex items-center gap-2">
                            <Layers3 className="size-4 text-primary" />
                            <h3 className="font-medium">{t("ui.editorWorkspaceTitle")}</h3>
                        </div>
                        <p className="text-sm leading-6 text-muted-foreground">{t("ui.editorWorkspaceDescription")}</p>
                        <CodeBlock
                            language="tsx"
                            className="border-border bg-zinc-950 dark:bg-zinc-950"
                            code={`"use client";

import { Editor } from "@graphood/sdk/react";
import "@graphood/sdk/react.css";
import config from "./graphood.config";
import type { SiteData } from "@graphood/sdk";

export function PageEditor({ draft }: { draft: SiteData | null }) {
  return (
    <Editor
      config={config}
      data={draft}
      title="Graphood editor"
      onChange={(nextDraft) => saveDraft(nextDraft)}
      onPublish={(published) => publishPage(published)}
    />
  );
}`}
                        />
                    </article>
                    <article className="space-y-4 bg-card p-5 sm:p-7">
                        <div className="flex items-center gap-2">
                            <Code2 className="size-4 text-primary" />
                            <h3 className="font-medium">{t("ui.previewTitle")}</h3>
                        </div>
                        <p className="text-sm leading-6 text-muted-foreground">{t("ui.previewDescription")}</p>
                        <CodeBlock
                            language="tsx"
                            className="border-border bg-zinc-950 dark:bg-zinc-950"
                            code={`"use client";

import { Preview } from "@graphood/sdk/react";
import config from "./graphood.config";

export default function EditorPreview() {
  return (
    <Preview
      config={config}
      allowedEditorOrigin="https://graphood.com"
    />
  );
}`}
                        />
                    </article>
                </div>
            </section>

            <section id="build" className="space-y-5 border-t border-border pt-8 scroll-mt-24">
                <div className="flex items-center gap-3">
                    <ArrowDown className="size-4 text-primary" />
                    <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("cli.run.title")}</h2>
                </div>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("cli.run.description")}</p>
                <CodeBlock language="bash" code={`npx graphood build --config ./graphood.config.tsx --out-dir ./graphood-build --version 1.0.0

# Upload an immutable editor bundle from CI
GRAPHOOD_API_KEY=gh_live_... npx graphood push --config ./graphood.config.tsx --version 1.0.0`} />
                <Link href="/developer/docs/authentication" className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
                    {t("ui.continueAuth")} <ArrowUpRight className="size-4" />
                </Link>
            </section>
        </div>
    );
}
