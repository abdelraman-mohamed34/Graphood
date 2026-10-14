import { getTranslations } from "next-intl/server";

import AuthPageShell from "../_components/auth-page-shell";
import { LoginForm } from "./_components/LoginForm";

interface LoginPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ params, searchParams }: LoginPageProps) {
  const { locale } = await params;
  const t = await getTranslations("auth.login");
  const query = await searchParams;

  return (
    <AuthPageShell
      locale={locale}
      query={query}
      page="login"
      intro={
        <>
          <div>
            <p className="mb-4 text-sm text-muted-foreground">{t("eyebrow")}</p>
            <h2 id="login-intro" className="max-w-xl text-[clamp(2.5rem,4.2vw,4.5rem)] font-bold leading-[1.05] tracking-[-0.055em] rtl:leading-[1.25] rtl:tracking-normal">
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
        </>
      }
    >
      <LoginForm className="w-full max-w-[420px]" />
    </AuthPageShell>
  );
}
