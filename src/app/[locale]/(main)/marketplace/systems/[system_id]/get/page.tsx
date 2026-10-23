"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Check, X, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import { PLAN_LIMITS, PlanType } from "@/shared/config/plans";
import {
    licenseTypes,
    LicenseType,
} from "@/shared/config/licensing";
import { useCreateOrder } from "@/features/billing/use-create-order";
import { useSystem } from "@/shared/lib/hooks";
import { useValidateCoupon } from "@/shared/lib/hooks/billings/use-validate-coupon";
import { getPendingOrderAction } from "@/shared/lib/actions/billing/pending-order.action";
import { Link, useRouter } from "@/i18n/navigation";
import { queryKeys } from "@/shared/lib/query";
import { getMarketplaceAccessAction } from "@/shared/lib/actions/billing/marketplace-access.action";

export default function Page() {
    const params = useParams<{ system_id: string }>();
    const systemId = params.system_id;
    const t = useTranslations("marketplace.purchase");

    const [selectedPlan, setSelectedPlan] = useState<PlanType>("PRO");
    const [selectedLicense, setSelectedLicense] = useState<LicenseType>("SUBSCRIPTION");
    const [usersCount] = useState<number>(1);
    const [couponCode, setCouponCode] = useState("");
    const [preview, setPreview] = useState<{
        originalAmount: number;
        discountAmount: number;
        discountPercentage: number;
        finalAmount: number;
        coupon?: {
            id: string;
            code: string;
        };
    } | null>(null);

    const { system, isLoading, error } = useSystem(systemId);
    const { createOrder, isCreating, cancelOrder, isCancellingOrder } = useCreateOrder();
    const pendingOrderQuery = useQuery({
        queryKey: queryKeys.orders.pendingForSystem(systemId),
        queryFn: () => getPendingOrderAction(systemId),
        enabled: Boolean(systemId),
    });
    const accessQuery = useQuery({
        queryKey: ["marketplace", "access", systemId],
        queryFn: () => getMarketplaceAccessAction({ systemId }),
        enabled: Boolean(systemId),
    });

    const {
        validateCoupon,
        isValidating,
        reset,
    } = useValidateCoupon();

    const router = useRouter();
    const access = accessQuery.data;
    const planRank = { STARTER: 0, PRO: 1, BUSINESS: 2 } as const;
    const activeSubscriptionPlan = access?.licenseType === "SUBSCRIPTION" && access.isActive
        ? access.plan as PlanType
        : undefined;
    const isPlanUpgrade = Boolean(activeSubscriptionPlan && planRank[selectedPlan] > planRank[activeSubscriptionPlan]);
    const isCurrentOrLowerPlan = Boolean(activeSubscriptionPlan && planRank[selectedPlan] <= planRank[activeSubscriptionPlan]);

    const plans = useMemo(() => {
        if (!system) return [];
        return [
            {
                id: "STARTER" as const,
                name: t("plans.starter.name"),
                tagline: t("plans.starter.tagline"),
                description: t("plans.starter.description"),
                monthlyPrice: Number(system.starter_price) || 0,
            },
            {
                id: "PRO" as const,
                name: t("plans.pro.name"),
                tagline: t("plans.pro.tagline"),
                description: t("plans.pro.description"),
                monthlyPrice: Number(system.pro_price) || 0,
            },
            {
                id: "BUSINESS" as const,
                name: t("plans.business.name"),
                tagline: t("plans.business.tagline"),
                description: t("plans.business.description"),
                monthlyPrice: Number(system.business_price) || 0,
            },
        ];
    }, [system, t]);

    const licenseLabel = (type: LicenseType) => t(`licenses.${type.toLowerCase()}.label`);
    const licenseShortDescription = (type: LicenseType) => t(`licenses.${type.toLowerCase()}.shortDescription`);
    const licenseDescription = (type: LicenseType) => t(`licenses.${type.toLowerCase()}.description`);

    const activePlan = useMemo(() => {
        return plans.find((p) => p.id === selectedPlan) || plans[1];
    }, [plans, selectedPlan]);

    const totalPrice = useMemo(() => {
        if (!system) return "0.00";

        if (selectedLicense === "SUBSCRIPTION") {
            const price = activePlan ? Number(activePlan.monthlyPrice) || 0 : 0;
            return (price * usersCount).toFixed(2);
        }

        if (selectedLicense === "RESELLER") {
            return (Number(system.reseller_price) || 0).toFixed(2);
        }

        return (Number(system.exclusive_price) || 0).toFixed(2);
    }, [selectedLicense, activePlan, usersCount, system]);

    const displayPrice = preview
        ? (Number(preview.finalAmount) || 0).toFixed(2)
        : totalPrice;

    const clearCoupon = () => {
        reset();
        setPreview(null);
    };

    const handleCouponCodeChange = (value: string) => {
        const normalizedValue = value.toUpperCase();
        setCouponCode(normalizedValue);
        if (preview?.coupon?.code && normalizedValue !== preview.coupon.code) {
            setPreview(null);
        }
    };

    const handleOrder = async () => {
        try {
            if (access?.tenantSlug && (access.licenseType !== "SUBSCRIPTION" || isCurrentOrLowerPlan)) {
                router.push(`/${access.tenantSlug}/dashboard/quickview`);
                return;
            }
            const payload = selectedLicense === "SUBSCRIPTION"
                ? {
                    systemId,
                    licenseType: "SUBSCRIPTION" as const,
                    plan: selectedPlan,
                    couponCode: couponCode.trim() || undefined,
                    upgrade: isPlanUpgrade,
                }
                : {
                    systemId,
                    licenseType: selectedLicense,
                    couponCode: couponCode.trim() || undefined,
                };

            const result = await createOrder(payload);
            console.log(result)

            if (!result?.success) {
                toast.error(t("feedback.orderFailed"));
                return;
            }

            if (result.isExisting) {
                toast.info(t("pendingOrder.redirecting"));
            } else {
                toast.success(t("feedback.orderCreated"));
            }
            router.push(`/marketplace/checkout/${result.orderId}`);
        } catch (error) {
            console.error("Order Creation Error:", error);
            toast.error(t("feedback.genericError"));
        }
    };

    const handleCancelOrder = async (orderId: string) => {
        try {
            await cancelOrder({ orderId, systemId });
            toast.success(t("pendingOrder.cancelled"));
        } catch {
            toast.error(t("pendingOrder.cancelFailed"));
        }
    };

    const getFeaturesList = (planKey: PlanType) => {
        const limits = PLAN_LIMITS[planKey];
        if (!limits) return [];

        return [
            { text: t("features.admins", { count: limits.maxAdmins }), included: true },
            { text: limits.hasReports ? t("features.advancedReports") : t("features.basicAnalytics"), included: limits.hasReports },
            { text: limits.hasWordAssistant ? t("features.wordAssistant") : t("features.noWordAssistant"), included: limits.hasWordAssistant },
            { text: limits.api ? t("features.fullApiAccess") : t("features.noApiAccess"), included: limits.api },
        ];
    };

    if (isLoading) {
        return (
            <div className="marketplace-purchase-surface flex min-h-[60vh] items-center justify-center bg-background">
                <Loader2 className="size-8 animate-spin text-primary" />
            </div>
        );
    }

    if (error || !system) {
        return (
            <div className="marketplace-purchase-surface flex min-h-[60vh] items-center justify-center bg-background text-sm text-muted-foreground">
                {t("loadError")}
            </div>
        );
    }

    const pendingOrder = pendingOrderQuery.data;

    return (
        <div className="marketplace-purchase-surface flex min-h-screen w-full justify-center bg-background px-4 pb-16 pt-8 sm:px-6">
            <div className="w-full max-w-4xl mx-auto p-6 font-sans">
                <h2 className="mb-6 text-2xl font-bold text-foreground">
                    {t("title")}
                </h2>

                {pendingOrder && (
                    <div className="mb-8 flex flex-col gap-4 rounded border border-amber-500/25 bg-amber-500/10 p-4 text-start sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3">
                            <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                            <div className="min-w-0">
                                <p className="font-semibold text-foreground">{t("pendingOrder.title")}</p>
                                <p className="mt-1 text-sm text-muted-foreground">{t("pendingOrder.description")}</p>
                            </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                            <Link href={`/marketplace/checkout/${pendingOrder.id}`}>
                                <button
                                    type="button"
                                    className="rounded-sm bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
                                >
                                    {t("pendingOrder.resume")}
                                </button>
                            </Link>
                            <button
                                type="button"
                                disabled={isCancellingOrder}
                                onClick={() => handleCancelOrder(pendingOrder.id)}
                                className="rounded border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                            >
                                {isCancellingOrder ? t("pendingOrder.cancelling") : t("pendingOrder.cancel")}
                            </button>
                        </div>
                    </div>
                )}

                {/* License Types Selection */}
                <div className="mb-5">
                    <h3 className="mb-3 text-sm font-semibold text-muted-foreground">
                        {t("chooseLicense")}
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {licenseTypes.map((type) => {
                            const isSelected = selectedLicense === type;
                            return (
                                <button
                                    key={type}
                                    type="button"
                                    onClick={() => {
                                        setSelectedLicense(type);
                                        clearCoupon();
                                    }}
                                    className={`rounded-sm border bg-card p-4 text-start transition-all ${isSelected
                                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                                        : "border-border hover:border-primary/50"
                                        }`}
                                >
                                    <div className="text-sm font-semibold text-foreground">
                                        {licenseLabel(type)}
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        {licenseShortDescription(type)}
                                    </p>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {selectedLicense === "SUBSCRIPTION" && (
                    <div className="w-full my-5">
                        <div className="grid grid-cols-1 overflow-visible border border-border bg-card md:grid-cols-3">
                            {plans.map((plan, index) => {
                                const isSelected = selectedPlan === plan.id;
                                const features = getFeaturesList(plan.id);

                                return (
                                    <div
                                        key={plan.id}
                                        onClick={() => {
                                            setSelectedPlan(plan.id);
                                            clearCoupon();
                                        }}
                                        className={`relative cursor-pointer p-6 sm:p-8 transition-all duration-200 flex flex-col justify-between  ${isSelected
                                            ? "border-primary border-1"
                                            : "bg-transparent hover:bg-muted/40"
                                            }`}
                                    >
                                        <div>
                                            {/* Target Audience Pill */}
                                            <div className="mb-4 inline-block rounded-sm border border-border bg-muted/30 px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                                {plan.tagline || "For growing teams"}
                                            </div>

                                            {/* Plan Title */}
                                            <h3 className="text-2xl sm:text-3xl font-normal mb-2">
                                                {plan.name}
                                            </h3>

                                            <p className="mb-6 min-h-[36px] text-xs font-light leading-relaxed text-muted-foreground">
                                                {plan.description || "Get started with interactive components and full ecosystem access."}
                                            </p>

                                            {/* Price Display */}
                                            <div className="mb-6">
                                                <div className="text-3xl sm:text-4xl font-light tracking-tight w-full flex justify-between items-end">
                                                    <div>
                                                        {(Number(plan.monthlyPrice) || 0).toFixed(0)}{" "}
                                                        <span className="text-sm font-normal text-muted-foreground">EGP</span>
                                                    </div>
                                                    <span className="mt-1 text-[11px] text-muted-foreground">
                                                        {t("perMonthShort")}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="text-xs font-semibold mb-4">
                                                {index === 0
                                                    ? "Includes:"
                                                    : `Everything in ${plans[index - 1]?.name || "previous"}, plus:`}
                                            </div>

                                            {/* Features List */}
                                            <ul className="space-y-3">
                                                {features.map((feature, idx) => (
                                                    <li
                                                        key={idx}
                                                        className={`flex items-start gap-2.5 text-xs font-light leading-snug ${feature.included
                                                            ? "text-muted-foreground"
                                                            : "text-muted-foreground/50 line-through"
                                                            }`}
                                                    >
                                                        {feature.included ? (
                                                            <Check className="w-3.5 h-3.5 text-white flex-shrink-0 mt-0.5 stroke-[2]" />
                                                        ) : (
                                                            <X className="mt-0.5 size-3.5 shrink-0 stroke-[2] text-muted-foreground/60" />
                                                        )}
                                                        <span>{feature.text}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Reseller Details */}
                {selectedLicense === "RESELLER" && (
                    <div className="mb-8">
                        <div className="relative overflow-hidden rounded-sm border border-border bg-card p-8 transition-all">

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                                <div className="md:col-span-2 space-y-2">
                                    <h3 className="text-2xl font-bold text-foreground">
                                        {licenseLabel("RESELLER")}
                                    </h3>
                                    <p className="text-sm font-light leading-relaxed text-muted-foreground">
                                        {licenseShortDescription("RESELLER")}
                                    </p>

                                    <ul className="flex flex-col gap-2 pt-3 text-xs text-muted-foreground">
                                        <li className="flex items-center gap-2">
                                            <Check className="w-4 h-4 text-primary shrink-0" />
                                            <span>حقوق إعادة البيع الكاملة</span>
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <Check className="w-4 h-4 text-primary shrink-0" />
                                            <span>دفع مرة واحدة بدون اشتراك</span>
                                        </li>
                                    </ul>
                                </div>

                                <div className="flex flex-col items-start justify-center border-t border-border pt-4 md:items-end md:border-s md:border-t-0 md:ps-6 md:pt-0">
                                    <span className="text-xs font-medium text-muted-foreground">السعر الكلي</span>
                                    <div className="mt-1 text-3xl font-extrabold text-foreground sm:text-4xl">
                                        {(Number(system.reseller_price) || 0).toFixed(0)}{" "}
                                        <span className="text-base font-normal text-muted-foreground">EGP</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Exclusive Details */}
                {selectedLicense === "EXCLUSIVE" && (
                    <div className="mb-8">
                        <div className="relative overflow-hidden rounded-sm border border-border bg-card p-8 transition-all">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                                <div className="md:col-span-2 space-y-2">
                                    <h3 className="text-2xl font-bold text-foreground">
                                        {licenseLabel("EXCLUSIVE")}
                                    </h3>
                                    <p className="text-sm font-light leading-relaxed text-muted-foreground">
                                        {licenseShortDescription("EXCLUSIVE")}
                                    </p>

                                    <ul className="flex flex-col gap-2 pt-3 text-xs text-muted-foreground">
                                        <li className="flex items-center gap-2">
                                            <Check className="w-4 h-4 text-primary shrink-0" />
                                            <span>ملكية حصرية بالكامل</span>
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <Check className="w-4 h-4 text-primary shrink-0" />
                                            <span>إزالة النظام من المعرض</span>
                                        </li>
                                    </ul>
                                </div>

                                <div className="flex flex-col items-start justify-center border-t border-border pt-4 md:items-end md:border-s md:border-t-0 md:ps-6 md:pt-0">
                                    <span className="text-xs font-medium text-muted-foreground">السعر الكلي</span>
                                    <div className="mt-1 text-3xl font-extrabold text-foreground sm:text-4xl">
                                        {(Number(system.exclusive_price) || 0).toFixed(0)}{" "}
                                        <span className="text-base font-normal text-muted-foreground">EGP</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <div className="mb-8">
                    <label className="text-sm font-medium text-foreground">
                        {t("coupon.label")}
                    </label>

                    <div className="mt-2 flex gap-2">
                        <input
                            value={couponCode}
                            onChange={(e) => handleCouponCodeChange(e.target.value)}
                            placeholder="SUMMER50"
                            className="flex-1 rounded-sm border border-input bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                        />

                        <button
                            type="button"
                            disabled={!couponCode || isValidating}
                            className="rounded-sm bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
                            onClick={async () => {
                                const result = await validateCoupon({
                                    systemId,
                                    code: couponCode.trim(),
                                    amount: Number(totalPrice),
                                    licenseType: selectedLicense,
                                    ...(selectedLicense === "SUBSCRIPTION"
                                        ? { plan: selectedPlan }
                                        : {}),
                                });

                                if (!result.success) {
                                    toast.error(t("feedback.invalidCoupon"));
                                    setPreview(null);
                                    return;
                                }

                                setPreview(result.data || null);
                                toast.success(t("feedback.couponApplied"));
                            }}
                        >
                            {isValidating ? (
                                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                            ) : (
                                t("coupon.apply")
                            )}
                        </button>
                    </div>
                </div>

                {/* Summary Box */}
                <div className="mb-8 bg-transparent pb-6">
                    <div className="space-y-5">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                                {t("summary.licenseMode")}
                            </p>
                            <p className="mt-1 font-medium text-foreground">
                                {licenseLabel(selectedLicense)}
                            </p>
                            <p className="mt-1 text-xs text-neutral-500">
                                {licenseDescription(selectedLicense)}
                            </p>
                        </div>

                        {selectedLicense === "SUBSCRIPTION" && activePlan && (
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                                    {t("summary.selectedTier")}
                                </p>
                                <p className="mt-1 font-medium text-foreground">
                                    {activePlan.name}
                                </p>
                                <p className="text-xs text-neutral-500 mt-0.5">
                                    {activePlan.description}
                                </p>
                            </div>
                        )}

                        {preview && preview.discountAmount > 0 && (
                            <>
                                <div className="flex justify-between text-sm text-foreground">
                                    <span>{t("summary.subtotal")}</span>
                                    <span>
                                        {(Number(preview.originalAmount) || 0).toFixed(2)} {system.currency}
                                    </span>
                                </div>

                                <div className="flex justify-between text-sm text-primary">
                                    <span>{t("summary.discount", { percentage: preview.discountPercentage })}</span>
                                    <span>
                                        -{(Number(preview.discountAmount) || 0).toFixed(2)} {system.currency}
                                    </span>
                                </div>
                            </>
                        )}

                        <div className="flex items-center justify-between border-t border-border pt-5">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                                    {t("summary.totalAmount")}
                                </p>
                                <p className="text-xs text-neutral-500 mt-0.5">
                                    {selectedLicense === "SUBSCRIPTION"
                                        ? t("summary.recurringFee")
                                        : t("summary.oneTimePurchase")}
                                </p>
                            </div>

                            <div className="text-end">
                                <div className="text-3xl font-bold text-foreground">
                                    {displayPrice} {system.currency}
                                </div>
                                {selectedLicense === "SUBSCRIPTION" && (
                                    <div className="text-xs text-neutral-400">
                                        {t("perMonth")}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Submit CTA */}
                <div className="flex items-center justify-end pt-4 border-t border-neutral-200/60 dark:border-neutral-800">
                    <Link href="/refund-policy" className="me-auto text-xs text-muted-foreground underline-offset-4 hover:underline">
                        {t("refundPolicyLink")}
                    </Link>
                    <button
                        onClick={handleOrder}
                        disabled={isCreating}
                        className="flex w-full items-center justify-center gap-2 rounded-sm bg-primary px-8 py-5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50 sm:w-auto"
                    >
                        {isCreating ? (
                            <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                {t("processing")}
                            </>
                        ) : (
                            <>
                                {access?.tenantSlug && (access.licenseType !== "SUBSCRIPTION" || isCurrentOrLowerPlan)
                                    ? "الباقة الحالية"
                                    : isPlanUpgrade
                                        ? "ترقية الباقة"
                                        : t("continueToCheckout", { price: displayPrice, currency: system.currency })}
                                <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
