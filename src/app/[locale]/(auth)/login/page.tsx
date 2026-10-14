import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { LoginForm } from "./_components/LoginForm";
import styles from "./login.module.css";

interface LoginPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ params, searchParams }: LoginPageProps) {
  const { locale } = await params;
  const t = await getTranslations("auth.login");
  const query = await searchParams;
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
          <Link href={{ pathname: "/login", query }} locale={locale === "ar" ? "en" : "ar"} lang={locale === "ar" ? "en" : "ar"} className={`${linkClassName} ${locale === "ar" ? "font-sans" : "font-arabic"}`}>
            {locale === "ar" ? "English" : "العربية"}
          </Link>
        </nav>
      </header>

      <div className="grid flex-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section aria-labelledby="login-intro" className="hidden min-w-0 flex-col justify-between gap-8 border-e border-border px-12 py-8 lg:flex xl:px-16">
          <div>
            <p className="mb-4 text-sm text-muted-foreground">{t("eyebrow")}</p>
            <h2 id="login-intro" className="max-w-xl text-[clamp(2.25rem,3.5vw,3.5rem)] font-medium leading-[1.08] tracking-[-0.055em] rtl:leading-[1.3] rtl:tracking-normal">
              {t("heroTitle")}<br />
              <span className="text-muted-foreground">{t("heroAccent")}</span>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">{t("heroDescription")}</p>
            <ul className="max-w-md border-t border-border mt-10">
              {(["systems", "workspaces", "developers"] as const).map((item, index) => (
                <li key={item} className="flex items-center gap-6 border-b border-border py-3">
                  <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
                  <span className="text-sm">{t(`areas.${item}`)}</span>
                </li>
              ))}
            </ul>
          </div>

          <p aria-hidden="true" className="mt-6 text-start font-sans text-[clamp(3rem,7vw,10rem)] font-medium leading-none tracking-[-0.075em]">
            <bdi dir="ltr">Graphood<span className="text-muted-foreground">.</span></bdi>
          </p>
        </section>

        <section aria-labelledby="login-title" className="flex min-w-0 items-center justify-center bg-card px-6 py-6 sm:px-10 lg:px-12 lg:py-8">
          <LoginForm className="w-full max-w-[420px]" />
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
