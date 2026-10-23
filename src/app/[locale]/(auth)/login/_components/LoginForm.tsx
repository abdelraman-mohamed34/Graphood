"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import { cn } from "@/lib/utils";
import AnimatedCta from "@/shared/_components/animated-cta";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { LoginInputType, LoginInputsSchema } from "@/shared/lib/schemas";
import { Link } from "@/i18n/navigation";
import { useLogin } from "@/shared/lib/hooks/auth/use-login";
import GoogleBtn from "./GoogleBtn";

export const linkClassName = "underline-offset-4 hover:underline hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

export function LoginForm({ className, ...props }: React.ComponentProps<"div">) {
  const { signInWithPassword, signInWithProvider, isPasswordLoading, isOAuthLoading } = useLogin();
  const t = useTranslations("auth.login");
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitError, setSubmitError] = React.useState(false);
  const busy = isPasswordLoading || isOAuthLoading;

  const { register, handleSubmit, formState: { errors } } = useForm<LoginInputType>({
    resolver: zodResolver(LoginInputsSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (data: LoginInputType) => {
    setSubmitError(false);
    try {
      await signInWithPassword(data);
    } catch {
      setSubmitError(true);
    }
  };

  const params = useSearchParams();
  const token = params.get("token");
  const tenant = params.get("tenant");
  const next = params.get("next");
  const registerQuery = new URLSearchParams();
  if (token && tenant) {
    registerQuery.set("token", token);
    registerQuery.set("tenant", tenant);
  }
  if (next) registerQuery.set("next", next);
  const registerQueryString = registerQuery.toString();
  const registerHref = registerQueryString ? `/register?${registerQueryString}` : "/register";
  const inputClassName = "h-11 rounded-sm bg-background px-4 text-base md:text-base focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className={cn("flex flex-col gap-5", className)} {...props}>
      <div>
        <p className="mb-2 text-sm text-muted-foreground">{t("formEyebrow")}</p>
        <h1 id="login-title" className="text-3xl font-medium leading-tight tracking-[-0.04em] rtl:leading-[1.4] rtl:tracking-normal">{t("title")}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("subtitle")}</p>
      </div>

      <form noValidate onSubmit={handleSubmit(onSubmit)} aria-busy={busy}>
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
          <legend className="sr-only">{t("title")}</legend>
          <Field>
            <FieldLabel htmlFor="email">{t("email")}</FieldLabel>
            <Input id="email" type="email" dir="ltr" autoComplete="email" placeholder="you@example.com" className={inputClassName} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} {...register("email")} />
            {errors.email && <p id="email-error" role="alert" className="text-sm text-destructive">{t("validation.email")}</p>}
          </Field>

          <Field>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <FieldLabel htmlFor="password">{t("password")}</FieldLabel>
              <Link href="/forgot_password" className={`${linkClassName} inline-flex min-h-11 items-center text-xs text-muted-foreground md:min-h-6`}>{t("forgotPassword")}</Link>
            </div>
            <div className="relative">
              <Input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" className={`${inputClassName} pe-14`} aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} {...register("password")} />
              <button type="button" aria-label={t(showPassword ? "hidePassword" : "showPassword")} aria-controls="password" aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 end-0 flex w-12 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50">
                {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
              </button>
            </div>
            {errors.password && <p id="password-error" role="alert" className="text-sm text-destructive">{t("validation.password")}</p>}
          </Field>

          {submitError && <p role="alert" className="border-s-2 border-destructive ps-3 text-sm leading-6 text-destructive">{t("errors.generic_login_error")}</p>}

          <AnimatedCta type="submit" disabled={busy} isLoading={isPasswordLoading} className="min-h-12 mt-7 w-full text-base md:text-base">
            {isPasswordLoading ? t("loggingIn") : t("submit")}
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
        {t("signupPrompt")}{" "}
        <Link href={registerHref} className={`${linkClassName} inline-flex min-h-11 items-center font-medium text-foreground hover:underline`}>{t("signup")}</Link>
      </p>
    </div>
  );
}
