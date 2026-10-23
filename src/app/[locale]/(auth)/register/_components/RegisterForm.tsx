"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { z } from "zod";

import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import AnimatedCta from "@/shared/_components/animated-cta";
import { useRegister } from "@/shared/lib/hooks/auth/use-register";
import { RegisterInputsSchema, type RegisterInputType } from "@/shared/lib/schemas";
import GoogleBtn from "../../login/_components/GoogleBtn";
import { linkClassName } from "../../login/_components/LoginForm";

type RegisterFormValues = RegisterInputType & { confirm_password: string };

export default function RegisterForm() {
  const t = useTranslations("auth.register");
  const { signUpWithPassword, signInWithProvider, isRegisterLoading, isOAuthLoading } = useRegister();
  const busy = isRegisterLoading || isOAuthLoading;
  const [submitError, setSubmitError] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState({ password: false, confirm_password: false });
  // Confirmation belongs to the form; the existing registration contract stays unchanged.
  const formSchema = useMemo(() => RegisterInputsSchema.extend({
    confirm_password: z.string().min(1, t("validation.confirmPassword")),
  }).refine((data) => data.password === data.confirm_password, {
    path: ["confirm_password"],
    message: t("validation.passwordMatch"),
  }), [t]);
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { first_name: "", last_name: "", email: "", password: "", confirm_password: "" },
  });

  const params = useSearchParams();
  const token = params.get("token");
  const tenant = params.get("tenant");
  const next = params.get("next");
  const loginQuery = new URLSearchParams();
  if (token && tenant) {
    loginQuery.set("token", token);
    loginQuery.set("tenant", tenant);
  }
  if (next) loginQuery.set("next", next);
  const loginQueryString = loginQuery.toString();
  const loginHref = loginQueryString ? `/login?${loginQueryString}` : "/login";
  const inputClassName = "h-11 rounded-sm bg-background px-4 text-base md:text-base focus-visible:ring-2 focus-visible:ring-ring";

  const onSubmit = async ({ first_name, last_name, email, password }: RegisterFormValues) => {
    setSubmitError(false);
    try {
      await signUpWithPassword({ first_name, last_name, email, password });
    } catch {
      setSubmitError(true);
    }
  };

  return (
    <div className="flex w-full max-w-[420px] flex-col gap-5">
      <div>
        <p className="mb-2 text-sm text-muted-foreground">{t("formEyebrow")}</p>
        <h1 id="register-title" className="text-3xl font-medium leading-tight tracking-[-0.04em] rtl:leading-[1.4] rtl:tracking-normal">{t("title")}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("subtitle")}</p>
      </div>

      <form noValidate onSubmit={handleSubmit(onSubmit)} aria-busy={busy}>
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
          <legend className="sr-only">{t("title")}</legend>
          <div className="grid grid-cols-2 gap-4">
            {(["first_name", "last_name"] as const).map((name) => (
              <Field key={name} className="min-w-0">
                <FieldLabel htmlFor={name}>{t(name === "first_name" ? "firstName" : "lastName")}</FieldLabel>
                <Input id={name} dir="auto" autoComplete={name === "first_name" ? "given-name" : "family-name"} className={inputClassName} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined} {...register(name)} />
                {errors[name] && <p id={`${name}-error`} role="alert" className="text-sm text-destructive">{t("validation.name")}</p>}
              </Field>
            ))}
          </div>

          <Field>
            <FieldLabel htmlFor="email">{t("email")}</FieldLabel>
            <Input id="email" type="email" dir="ltr" autoComplete="email" placeholder="you@example.com" className={inputClassName} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} {...register("email")} />
            {errors.email && <p id="email-error" role="alert" className="text-sm text-destructive">{t("validation.email")}</p>}
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(["password", "confirm_password"] as const).map((name) => (
              <Field key={name} className="min-w-0">
                <FieldLabel htmlFor={name}>{t(name === "password" ? "password" : "confirmPassword")}</FieldLabel>
                <div className="relative">
                  <Input id={name} type={visiblePasswords[name] ? "text" : "password"} autoComplete="new-password" className={`${inputClassName} pe-14`} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : name === "password" ? "password-hint" : undefined} {...register(name)} />
                  <button type="button" aria-label={t(visiblePasswords[name] ? "hidePassword" : "showPassword")} aria-controls={name} aria-pressed={visiblePasswords[name]} onClick={() => setVisiblePasswords((current) => ({ ...current, [name]: !current[name] }))} className="absolute inset-y-0 end-0 flex w-12 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50">
                    {visiblePasswords[name] ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                  </button>
                </div>
                {errors[name] && <p id={`${name}-error`} role="alert" className="text-sm text-destructive">{name === "password" ? t("validation.password") : errors.confirm_password?.message}</p>}
              </Field>
            ))}
          </div>
          <p id="password-hint" className="text-xs leading-5 text-muted-foreground">{t("passwordHint")}</p>

          {submitError && <p role="alert" className="border-s-2 border-destructive ps-3 text-sm leading-6 text-destructive">{t("registrationError")}</p>}

          <AnimatedCta type="submit" disabled={busy} isLoading={isRegisterLoading} className="min-h-12 w-full text-base md:text-base">
            {isRegisterLoading ? t("creatingAccount") : t("submit")}
          </AnimatedCta>

          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
            <span>{t("socialDivider")}</span>
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
          </div>
          <GoogleBtn appearance="cta" disabled={busy} isLoading={isOAuthLoading} label={isOAuthLoading ? t("connectingGoogle") : t("socialGoogle")} className="min-h-12 text-base md:text-base" onClick={() => signInWithProvider("google")} />
        </fieldset>
      </form>

      <p className="border-t border-border pt-4 text-center text-sm leading-6 text-muted-foreground">
        {t("loginPrompt")}{" "}
        <Link href={loginHref} className={`${linkClassName} inline-flex min-h-11 items-center font-medium text-foreground hover:underline`}>
          {t("login")}
        </Link>
      </p>
    </div>
  );
}
