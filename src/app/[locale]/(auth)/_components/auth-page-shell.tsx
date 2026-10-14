import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import styles from "./auth-page.module.css";

interface AuthPageShellProps {
  locale: string;
  query: Record<string, string | string[] | undefined>;
  page: "login" | "register";
  intro: ReactNode;
  children: ReactNode;
}

export default async function AuthPageShell({ locale, query, page, intro, children }: AuthPageShellProps) {
  const t = await getTranslations(`auth.${page}`);
  const linkClassName = "inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

  return (
    <main className={`${styles.page} flex min-h-svh flex-col bg-background text-foreground`}>
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border px-6 py-2 sm:px-10 lg:px-12">
        <Link href="/" aria-label={t("backHome")} className="text-2xl font-medium leading-none tracking-[-0.06em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
          <span dir="ltr" className="font-sans">Graphood</span>
        </Link>
        <nav aria-label={t("navigation")} className="flex flex-wrap items-center gap-x-6">
          <Link href="/" className={linkClassName}>
            <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
            {t("backHome")}
          </Link>
          <Link href={{ pathname: `/${page}`, query }} locale={locale === "ar" ? "en" : "ar"} lang={locale === "ar" ? "en" : "ar"} className={`${linkClassName} ${locale === "ar" ? "font-sans" : "font-arabic"}`}>
            {locale === "ar" ? "English" : "العربية"}
          </Link>
        </nav>
      </header>

      <div className="grid flex-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section aria-labelledby={`${page}-intro`} className="hidden min-w-0 flex-col justify-between gap-8 border-e border-border px-12 py-8 lg:flex xl:px-16">
          {intro}
        </section>
        <section aria-labelledby={`${page}-title`} className="flex min-w-0 items-center justify-center bg-card px-6 py-6 sm:px-10 lg:px-12 lg:py-8">
          {children}
        </section>
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-border px-4 py-2 text-start text-xs text-muted-foreground sm:px-10 lg:px-12">
        <span className="min-w-0 leading-5">{t("footer")}</span>
        <Link href="/marketplace" aria-label={t("explore")} className={`${linkClassName} shrink-0 whitespace-nowrap text-xs`}>
          <span className="sm:hidden">{t("exploreShort")}</span>
          <span className="hidden sm:inline">{t("explore")}</span>
          <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 rtl:-rotate-90" />
        </Link>
      </footer>
    </main>
  );
}
