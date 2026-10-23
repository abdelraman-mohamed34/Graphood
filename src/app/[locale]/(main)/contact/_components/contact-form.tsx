"use client";

import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import AnimatedCta from "@/shared/_components/animated-cta";
import { contactSchema, type ContactInput } from "@/shared/lib/schemas/contact.schema";
import { useContactMessage } from "@/shared/lib/hooks/contact/use-contact-message";

const defaultValues: ContactInput = { fullName: "", email: "", phone: "", category: "general", subject: "", message: "", website: "" };
const inputClassName = "h-12 rounded-none border-input bg-background px-3 text-base shadow-none focus-visible:border-white focus-visible:ring-1 focus-visible:ring-white md:text-base dark:bg-background dark:disabled:bg-background";
const labelClassName = "min-h-6 leading-6";
const errorClassName = "text-sm leading-6 text-destructive";

export default function ContactForm() {
    const t = useTranslations("contactUs");
    const submission = useContactMessage();
    const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactInput>({ resolver: zodResolver(contactSchema), defaultValues });
    const submissionError = submission.isError ? "error" : submission.data && !submission.data.success ? submission.data.code === "INVALID" ? "validation" : "error" : null;

    return (
        <section className="min-w-0 border border-border bg-card p-5 sm:p-8 lg:p-10" aria-labelledby="contact-form-heading">
            <div className="mb-7">
                <div>
                    <h2 id="contact-form-heading" className="text-2xl font-medium leading-tight tracking-tight rtl:leading-relaxed rtl:tracking-normal sm:text-3xl">{t("formTitle")}</h2>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{t("formDescription")}</p>
                </div>
            </div>
            <form noValidate aria-busy={submission.isPending} onSubmit={handleSubmit((values) => {
                if (submission.isPending) return;
                submission.mutate(values, { onSuccess: (result) => { if (result.success) reset(defaultValues); } });
            })}>
                <fieldset disabled={submission.isPending} className="grid min-w-0 gap-x-5 gap-y-5 sm:grid-cols-2">
                    <legend className="sr-only">{t("formTitle")}</legend>
                    <div className="min-w-0 space-y-2">
                        <Label htmlFor="contact-name" className={labelClassName}>{t("fullName")}</Label>
                        <Input id="contact-name" autoComplete="name" {...register("fullName")} placeholder={t("placeholderName")} maxLength={120} aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? "contact-name-error" : undefined} className={inputClassName} />
                        {errors.fullName && <p id="contact-name-error" role="alert" className={errorClassName}>{t("fieldsValidation.fullName")}</p>}
                    </div>
                    <div className="min-w-0 space-y-2">
                        <Label htmlFor="contact-email" className={labelClassName}>{t("emailField")}</Label>
                        <Input id="contact-email" type="email" dir="ltr" autoComplete="email" autoCapitalize="none" {...register("email")} placeholder={t("placeholderEmail")} maxLength={254} aria-invalid={!!errors.email} aria-describedby={errors.email ? "contact-email-error" : undefined} className={inputClassName} />
                        {errors.email && <p id="contact-email-error" role="alert" className={errorClassName}>{t("fieldsValidation.email")}</p>}
                    </div>
                    <div className="min-w-0 space-y-2">
                        <Label htmlFor="contact-phone" className={labelClassName}>{t("phoneField")}</Label>
                        <Input id="contact-phone" type="tel" dir="ltr" autoComplete="tel" {...register("phone")} placeholder={t("placeholderPhone")} className={inputClassName} />
                    </div>
                    <div className="min-w-0 space-y-2">
                        <Label htmlFor="contact-category" className={labelClassName}>{t("category")}</Label>
                        <div className="relative">
                            <select id="contact-category" {...register("category")} aria-invalid={!!errors.category} aria-describedby={errors.category ? "contact-category-error" : undefined} className="h-12 w-full min-w-0 appearance-none border border-input bg-background ps-3 pe-10 text-base outline-none focus-visible:border-white focus-visible:ring-1 focus-visible:ring-white disabled:opacity-50">
                                {(["general", "sales", "techSupport", "partnerships"] as const).map((category) => <option key={category} value={category}>{t(`categories.${category}`)}</option>)}
                            </select>
                            <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        </div>
                        {errors.category && <p id="contact-category-error" role="alert" className={errorClassName}>{t("fieldsValidation.category")}</p>}
                    </div>
                    <div className="min-w-0 space-y-2 sm:col-span-2">
                        <Label htmlFor="contact-subject" className={labelClassName}>{t("subject")}</Label>
                        <Input id="contact-subject" {...register("subject")} placeholder={t("placeholderSubject")} maxLength={180} aria-invalid={!!errors.subject} aria-describedby={errors.subject ? "contact-subject-error" : undefined} className={inputClassName} />
                        {errors.subject && <p id="contact-subject-error" role="alert" className={errorClassName}>{t("fieldsValidation.subject")}</p>}
                    </div>
                    <div className="min-w-0 space-y-2 sm:col-span-2">
                        <Label htmlFor="contact-message" className={labelClassName}>{t("message")}</Label>
                        <Textarea id="contact-message" {...register("message")} placeholder={t("placeholderMessage")} maxLength={5000} rows={5} aria-invalid={!!errors.message} aria-describedby={errors.message ? "contact-message-error" : undefined} className={`${inputClassName} h-auto min-h-36 resize-y py-3 leading-7`} />
                        {errors.message && <p id="contact-message-error" role="alert" className={errorClassName}>{t("fieldsValidation.message")}</p>}
                    </div>
                    <input {...register("website")} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                    <div className="space-y-4 border-t border-border pt-5 sm:col-span-2">
                        {submissionError && <p role="alert" className={`${errorClassName} border-s-2 border-destructive ps-3`}>{t(submissionError)}</p>}
                        {submission.data?.success && <p role="status" className="text-sm leading-6 text-muted-foreground">{t("success")}</p>}
                        <AnimatedCta type="submit" disabled={submission.isPending} isLoading={submission.isPending} className="w-full text-base md:text-lg">{submission.isPending ? t("sending") : t("submit")}</AnimatedCta>
                    </div>
                </fieldset>
            </form>
        </section>
    );
}
