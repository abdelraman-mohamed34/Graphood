import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import ContactForm from "./_components/contact-form";
import { ContactHeading, ContactReveal } from "./_components/contact-reveal";
import styles from "./_components/contact.module.css";

const linkClassName = "group inline-flex min-h-11 max-w-full items-center gap-3 text-lg leading-7 tracking-tight transition-colors hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none sm:text-xl";
const arrowClassName = "size-5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none rtl:-rotate-90 rtl:group-hover:-translate-x-0.5";

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "contactUs" });

    return (
        <main className={`${styles.page} mx-auto w-full max-w-[1440px] min-w-0 bg-background px-4 py-10 text-start text-foreground sm:px-8 sm:py-14 lg:px-12 lg:py-16`}>
            <header className="mb-8 border-b border-border pb-8 sm:mb-12 sm:pb-12">
                <ContactReveal><p className="mb-5 text-xs uppercase tracking-[0.12em] text-muted-foreground rtl:tracking-normal">{t("title")}</p></ContactReveal>
                <div className="grid items-end gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:gap-12">
                    <ContactHeading first={t("headline.first")} second={t("headline.second")} />
                    <ContactReveal delay={0.12}><p className="max-w-md text-base leading-8 text-muted-foreground lg:pb-1">{t("subtitle")}</p></ContactReveal>
                </div>
            </header>

            <div className="grid min-w-0 items-start gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
                <ContactReveal delay={0.08}>
                <section className="min-w-0 lg:pt-2" aria-labelledby="contact-direct-heading">
                    <div className="mb-6">
                        <div>
                            <h2 id="contact-direct-heading" className="text-2xl font-medium leading-tight tracking-tight rtl:leading-relaxed rtl:tracking-normal sm:text-3xl">{t("directInfo")}</h2>
                            <p className="mt-3 max-w-sm text-sm leading-7 text-muted-foreground">{t("directDescription")}</p>
                        </div>
                    </div>
                    <div className="divide-y divide-border border-y border-border">
                        <div className="py-5">
                            <p className="mb-1 text-xs text-muted-foreground">{t("email")}</p>
                            <a href="mailto:contact@graphood.com" className={`${linkClassName} break-all`}><bdi dir="ltr">{t("emailBadge")}</bdi><ArrowUpRight aria-hidden="true" strokeWidth={1.8} className={arrowClassName} /></a>
                        </div>
                        <div className="py-5">
                            <p className="mb-1 text-xs text-muted-foreground">{t("whatsapp")}</p>
                            <a href="https://wa.me/201021079171" target="_blank" rel="noopener noreferrer" className={linkClassName}><bdi dir="ltr">{t("whatsappNumber")}</bdi><ArrowUpRight aria-hidden="true" strokeWidth={1.8} className={arrowClassName} /></a>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-x-7 gap-y-2 py-5">
                        <a href="https://instagram.com/graphoodhq" target="_blank" rel="noopener noreferrer" className={linkClassName}><bdi dir="ltr">Instagram</bdi><ArrowUpRight aria-hidden="true" strokeWidth={1.8} className={arrowClassName} /></a>
                        <a href="https://www.linkedin.com/company/graphood" target="_blank" rel="noopener noreferrer" className={linkClassName}><bdi dir="ltr">LinkedIn</bdi><ArrowUpRight aria-hidden="true" strokeWidth={1.8} className={arrowClassName} /></a>
                    </div>
                    <div className="mt-3 border-t border-border pt-6">
                        <p className="mb-3 text-sm leading-7 text-muted-foreground">{t("faqDescription")}</p>
                        <Link href="/faq" className={linkClassName}>{t("faqLink")}<ArrowUpRight aria-hidden="true" strokeWidth={1.8} className={arrowClassName} /></Link>
                    </div>
                </section>
                </ContactReveal>
                <ContactReveal delay={0.16}><ContactForm /></ContactReveal>
            </div>
        </main>
    );
}
