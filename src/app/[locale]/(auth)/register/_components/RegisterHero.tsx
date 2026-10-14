import { getTranslations } from "next-intl/server";

export default async function RegisterHero() {
  const t = await getTranslations("auth.register");

  return (
    <>
      <div>
        <p className="mb-4 text-sm text-muted-foreground">{t("eyebrow")}</p>
        <h2 id="register-intro" className="max-w-xl text-[clamp(2.5rem,4.2vw,4.5rem)] font-bold leading-[1.05] tracking-[-0.055em] rtl:leading-[1.25] rtl:tracking-normal">
          {t("heroTitle")}<br />
          <span className="text-muted-foreground">{t("heroAccent")}</span>
        </h2>
        <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">{t("heroDescription")}</p>
        <ol className="mt-10 max-w-md border-t border-border">
          {(["account", "systems", "team"] as const).map((step, index) => (
            <li key={step} className="flex items-center gap-6 border-b border-border py-3">
              <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
              <span className="text-sm">{t(`steps.${step}`)}</span>
            </li>
          ))}
        </ol>
      </div>
      <p aria-hidden="true" className="mt-6 text-start font-sans text-[clamp(3rem,7vw,10rem)] font-medium leading-none tracking-[-0.075em]">
        <bdi dir="ltr">Graphood<span className="text-muted-foreground">.</span></bdi>
      </p>
    </>
  );
}
