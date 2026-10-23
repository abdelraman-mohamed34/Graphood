"use client";

import { AlertTriangle, ArrowUpRight, KeyRound, LockKeyhole, Server, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { CodeBlock } from "@/shared/_components/code-block";
import { InlineCode } from "@/shared/_components/inline-code";

export default function AuthenticationPage() {
    const t = useTranslations("AuthenticationPage");
    const authErrors = [
        { code: "MISSING_API_KEY", description: t("errors.list.MISSING_API_KEY") },
        { code: "INVALID_API_KEY", description: t("errors.list.INVALID_API_KEY") },
        { code: "REVOKED_API_KEY", description: t("errors.list.REVOKED_API_KEY") },
        { code: "SYSTEM_NOT_FOUND", description: t("errors.list.SYSTEM_NOT_FOUND") },
    ];

    return (
        <div className="w-full max-w-5xl space-y-12 py-6 sm:space-y-16 sm:py-10">
            <header className="max-w-3xl space-y-5">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-primary">
                    <LockKeyhole className="size-3.5" />
                    {t("title")}
                </div>
                <h1 className="text-4xl font-medium leading-[1.05] tracking-[-0.055em] sm:text-6xl">{t("title")}</h1>
                <p className="text-base leading-7 text-muted-foreground sm:text-lg">{t("description")}</p>
            </header>

            <section className="grid gap-px overflow-hidden border border-border bg-border md:grid-cols-2">
                <article className="bg-card p-6 sm:p-8">
                    <Server className="mb-10 size-5 text-primary" />
                    <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("ui.serverTitle")}</h2>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{t("ui.serverDescription")}</p>
                    <CodeBlock
                        language="typescript"
                        className="mt-6 border-border bg-zinc-950 dark:bg-zinc-950"
                        code={`import { Graphood } from "@graphood/sdk";

const graphood = new Graphood({
  apiKey: process.env.GRAPHOOD_API_KEY!,
  tenantSlug: "your-workspace",
});`}
                    />
                </article>
                <article className="bg-card p-6 sm:p-8">
                    <ShieldCheck className="mb-10 size-5 text-primary" />
                    <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("ui.browserTitle")}</h2>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{t("ui.browserDescription")}</p>
                    <CodeBlock
                        language="typescript"
                        className="mt-6 border-border bg-zinc-950 dark:bg-zinc-950"
                        code={`import { Graphood } from "@graphood/sdk";

const graphood = new Graphood({
  proxyUrl: "/api/graphood",
});`}
                    />
                </article>
            </section>

            <section className="space-y-5">
                <div className="flex items-center gap-3">
                    <KeyRound className="size-5 text-primary" />
                    <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("generate.title")}</h2>
                </div>
                <p className="text-sm leading-6 text-muted-foreground">{t("generate.description")}</p>
                <ol className="grid gap-3 sm:grid-cols-2">
                    {["step1", "step2", "step3", "step4", "step5"].map((step, index) => (
                        <li key={step} className="flex items-start gap-3 border border-border bg-background p-4 text-sm leading-6 text-muted-foreground">
                            <span className="font-mono text-primary">0{index + 1}</span>
                            <span>{t.rich(`generate.steps.${step}`, { strong1: (chunks) => <strong className="font-medium text-foreground">{chunks}</strong> })}</span>
                        </li>
                    ))}
                </ol>
            </section>

            <section className="space-y-5 border border-primary/20 bg-primary/5 p-6 sm:p-8">
                <div className="flex items-center gap-3">
                    <ShieldCheck className="size-5 text-primary" />
                    <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("ui.proxyTitle")}</h2>
                </div>
                <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{t("ui.proxyDescription")}</p>
                <CodeBlock
                    language="typescript"
                    className="border-border bg-zinc-950 dark:bg-zinc-950"
                    code={`import { createGraphoodReadProxy } from "@graphood/sdk/server";

export const GET = createGraphoodReadProxy({
  allowedEndpoints: ["tenant", "subscription"],
  async authorize(request) {
    const workspace = await requireAuthorizedWorkspace(request);
    if (!workspace) return null;
    return {
      apiKey: process.env.GRAPHOOD_API_KEY!,
      tenantSlug: workspace.slug,
    };
  },
});`}
                />
                <p className="flex items-start gap-2 text-sm font-medium leading-6 text-foreground">
                    <AlertTriangle className="mt-1 size-4 shrink-0 text-primary" />
                    {t("ui.keyRule")}
                </p>
            </section>

            <section className="space-y-5">
                <h2 className="text-2xl font-medium tracking-[-0.04em]">{t("errors.title")}</h2>
                <div className="overflow-x-auto border border-border">
                    <table className="w-full min-w-[34rem] text-start text-sm">
                        <thead className="border-b border-border bg-card text-muted-foreground">
                            <tr>
                                <th className="px-5 py-4 text-start font-medium">{t("errors.headers.code")}</th>
                                <th className="px-5 py-4 text-start font-medium">{t("errors.headers.description")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {authErrors.map((error) => (
                                <tr key={error.code} className="transition-colors hover:bg-card">
                                    <td className="px-5 py-4"><InlineCode color="danger">{error.code}</InlineCode></td>
                                    <td className="px-5 py-4 leading-6 text-muted-foreground">{error.description}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <div className="flex flex-wrap gap-4 border-t border-border pt-6">
                <Link href="/developer/docs/quick-start" className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
                    <ArrowUpRight className="size-4 rtl:-rotate-90" />
                    {t("example.title")}
                </Link>
            </div>
        </div>
    );
}
