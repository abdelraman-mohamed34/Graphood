import { Blocks, CreditCard, ReceiptText, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import ScrollReveal, { RevealWords } from "@/shared/_components/scroll-reveal";

const principles = [
    { id: "modular", icon: Blocks },
    { id: "licensing", icon: ReceiptText },
    { id: "workspaces", icon: Users },
    { id: "billing", icon: CreditCard },
] as const;

export default async function AboutGrid() {
    const t = await getTranslations("about.principles");
    const title = t("title");

    return (
        <section id="about-principles" aria-labelledby="about-principles-title" className="scroll-mt-8 border-b border-border px-4 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
            <div className="mx-auto max-w-[1440px]">
                <div className="mb-8 grid items-end gap-5 lg:mb-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-16">
                    <div>
                        <ScrollReveal><p className="mb-5 text-xs uppercase tracking-[0.12em] text-muted-foreground rtl:tracking-normal">{t("eyebrow")}</p></ScrollReveal>
                        <ScrollReveal mode="words"><h2 id="about-principles-title" aria-label={title} className="text-[clamp(2rem,4vw,3.5rem)] font-medium leading-[1.12] tracking-[-0.045em] rtl:leading-[1.4] rtl:tracking-normal"><span aria-hidden="true"><RevealWords text={title} /></span></h2></ScrollReveal>
                    </div>
                    <ScrollReveal delay={0.08}><p className="max-w-lg text-base leading-8 text-muted-foreground">{t("description")}</p></ScrollReveal>
                </div>
                <div className="grid gap-4 md:grid-cols-2 lg:gap-6">
                    {principles.map(({ id, icon: Icon }, index) => (
                        <ScrollReveal key={id} delay={(index % 2) * 0.06} className="flex">
                            <article className="w-full border border-border bg-[#191919] p-6 transition-colors duration-200 hover:border-neutral-500 motion-reduce:transition-none sm:p-8">
                                <div className="mb-8 flex items-center justify-between">
                                    <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
                                    <Icon aria-hidden="true" strokeWidth={1.5} className="size-6 text-muted-foreground" />
                                </div>
                                <h3 className="text-2xl font-medium leading-snug tracking-tight rtl:tracking-normal">{t(`items.${id}.title`)}</h3>
                                <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground">{t(`items.${id}.description`)}</p>
                            </article>
                        </ScrollReveal>
                    ))}
                </div>
            </div>
        </section>
    );
}
