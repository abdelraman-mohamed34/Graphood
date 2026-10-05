"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Tenant } from "@/shared/lib/schemas/tenants.schema";
import { useTenant } from "@/shared/lib/hooks/tenants/use-tenant";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Image from "next/image";
import { toast } from "sonner";
import { uploadTenantLogoAction } from "@/shared/lib/actions/tenants/upload-tenant-logo.action";
import { useLocale, useTranslations } from "next-intl";
import { checkTenantSlugAvailabilityAction } from "@/shared/lib/actions/tenants/update-tenant.action";

type FormValues = {
    name: string;
    slug: string;
    email: string;
    phone: string;
    country: string;
    city: string;
    address: string;
    timezone: string;
    logo: FileList;
    primary_color: string;
};

export function GeneralSettingsForm({ tenant }: { tenant: Tenant }) {
    const t = useTranslations("dashboard.settings");
    const locale = useLocale() as "ar" | "en";
    const { updateTenant, isUpdating } = useTenant();
    const [slugValue, setSlugValue] = useState(tenant.slug);
    const [slugAvailability, setSlugAvailability] = useState<"available" | "taken" | "checking" | null>(() => {
        const normalized = tenant.slug.trim().toLowerCase();
        return !normalized || normalized === tenant.slug ? null : null;
    });
    const [preview, setPreview] = useState<string | null>(
        tenant.logo_url || null
    );

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<FormValues>({
        defaultValues: {
            name: tenant.name,
            slug: tenant.slug,
            email: tenant.email,
            phone: tenant.phone ?? "",
            country: tenant.country ?? "",
            city: tenant.city ?? "",
            address: tenant.address ?? "",
            timezone: tenant.timezone ?? "Africa/Cairo",
            primary_color: tenant.primary_color ?? "#000000",
        },
    });

    const logoRegister = register("logo");

    useEffect(() => {
        return () => {
            if (preview?.startsWith("blob:")) {
                URL.revokeObjectURL(preview);
            }
        };
    }, [preview]);


    useEffect(() => {
        reset({
            name: tenant.name,
            slug: tenant.slug,
            email: tenant.email,
            phone: tenant.phone ?? "",
            country: tenant.country ?? "",
            city: tenant.city ?? "",
            address: tenant.address ?? "",
            timezone: tenant.timezone ?? "Africa/Cairo",
            primary_color: tenant.primary_color ?? "#000000",
        });
    }, [tenant, reset]);

    useEffect(() => {
        const normalized = slugValue.trim().toLowerCase();
        if (!normalized || normalized === tenant.slug) {
            return;
        }

        let cancelled = false;

        const timer = window.setTimeout(async () => {
            if (!cancelled) {
                setSlugAvailability("checking");
            }
            const result = await checkTenantSlugAvailabilityAction({
                tenantSlug: tenant.slug,
                slug: normalized,
                currentTenantSlug: tenant.slug,
                locale,
            });
            if (!cancelled) {
                setSlugAvailability(result.available ? "available" : "taken");
            }
        }, 350);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [locale, slugValue, tenant.slug]);

    async function onSubmit(values: FormValues) {
        const file = values.logo?.[0];

        let logo_url = tenant.logo_url;

        if (file) {
            const allowedTypes = [
                "image/png",
                "image/jpeg",
                "image/jpg",
                "image/webp",
            ];

            const maxSize = 2 * 1024 * 1024; // 2 MB

            if (!allowedTypes.includes(file.type)) {
                toast.error(
                    t("feedback.invalidImageType")
                );
                return;
            }

            if (file.size > maxSize) {
                toast.error(
                    t("feedback.imageTooLarge")
                );
                return;
            }

            const upload = await uploadTenantLogoAction(locale, tenant.slug, file);
            if (!upload.success) {
                toast.error(t("feedback.invalidImageType"));
                return;
            }
            logo_url = upload.logoUrl;
        }

        updateTenant({
            name: values.name.trim(),
            slug: values.slug.trim().toLowerCase(),
            email: values.email.trim(),
            phone: values.phone,
            country: values.country,
            city: values.city,
            address: values.address,
            timezone: values.timezone,
            primary_color: values.primary_color,
            logo_url,
        });
    }

    return (
        <Card className="ring-0 border-0 shadow-none flex items-center">
            <CardContent className="p-2 max-w-5xl w-full">
                <form
                    onSubmit={handleSubmit(onSubmit)}
                    className="space-y-6"
                >
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="name">{t("fields.name")}</Label>
                            <Input
                                id="name"
                                {...register("name")}
                            />
                            {errors.name && (
                                <p className="text-sm text-destructive">
                                    {errors.name.message}
                                </p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="slug">{t("fields.slug")}</Label>
                            <Input
                                id="slug"
                                {...register("slug", { onChange: (event) => setSlugValue(event.target.value) })}
                                className={slugAvailability === "available" ? "border-green-500 focus-visible:ring-green-500" : slugAvailability === "taken" ? "border-red-500 focus-visible:ring-red-500" : undefined}
                            />
                            {slugAvailability === "available" && <p className="text-sm text-green-600">Slug is available.</p>}
                            {slugAvailability === "taken" && <p className="text-sm text-destructive">Slug is already in use.</p>}
                            {errors.slug && (
                                <p className="text-sm text-destructive">
                                    {errors.slug.message}
                                </p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="email">{t("fields.email")}</Label>
                            <Input
                                id="email"
                                type="email"
                                {...register("email")}
                            />
                            {errors.email && (
                                <p className="text-sm text-destructive">
                                    {errors.email.message}
                                </p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="phone">{t("fields.phone")}</Label>
                            <Input
                                id="phone"
                                {...register("phone")}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="country">{t("fields.country")}</Label>
                            <Input
                                id="country"
                                {...register("country")}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="city">{t("fields.city")}</Label>
                            <Input
                                id="city"
                                {...register("city")}
                            />
                        </div>

                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="address">{t("fields.address")}</Label>
                            <Input
                                id="address"
                                {...register("address")}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="timezone">{t("fields.timezone")}</Label>
                            <Input
                                id="timezone"
                                {...register("timezone")}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="primary_color">
                                {t("fields.primaryColor")}
                            </Label>
                            <Input
                                id="primary_color"
                                type="color"
                                {...register("primary_color")}
                            />
                        </div>

                        <div className="space-y-3 md:col-span-2">
                            <Label>{t("logo.title")}</Label>

                            <label
                                htmlFor="logo"
                                className="group flex cursor-pointer items-center gap-5 rounded-xl border-2 border-dashed border-muted-foreground/25 p-5 transition hover:border-primary hover:bg-muted/40"
                            >
                                <div className="relative h-24 w-24 overflow-hidden rounded-xl border bg-muted">
                                    {preview ? (
                                        <Image
                                            src={preview}
                                            alt={t("logo.alt")}
                                            fill
                                            sizes="96px"
                                            className="object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                                            {t("logo.none")}
                                        </div>
                                    )}
                                </div>

                                <div className="flex-1">
                                    <p className="font-medium">
                                        {t("logo.choose")}
                                    </p>

                                    <p className="mt-1 text-sm text-muted-foreground">
                                        {t("logo.requirements")}
                                    </p>

                                    {preview?.startsWith("blob:") && (
                                        <p className="mt-2 text-sm text-primary">
                                            {t("logo.selected")}
                                        </p>
                                    )}
                                </div>

                                <Input
                                    id="logo"
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    {...logoRegister}
                                    onChange={(e) => {
                                        logoRegister.onChange(e);
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        setPreview(URL.createObjectURL(file));
                                    }}
                                />
                            </label>
                        </div>


                    </div>

                    <div className="flex justify-end rtl:justify-start">
                        <Button
                            type="submit"
                            disabled={isUpdating}
                        >
                            {isUpdating ? t("saving") : t("save")}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
