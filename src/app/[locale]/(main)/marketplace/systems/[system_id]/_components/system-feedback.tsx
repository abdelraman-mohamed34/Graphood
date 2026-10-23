"use client";

import { useState } from "react";
import { Heart, Star, Users } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import AnimatedCta from "@/shared/_components/animated-cta";
import { useSystemFeedback } from "@/shared/lib/hooks/systems/use-system-feedback";

export default function SystemFeedback({ systemId }: { systemId: string }) {
    const t = useTranslations("marketplace.details.feedback");
    const format = useFormatter();
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState("");
    const { feedback, review, like } = useSystemFeedback(systemId);
    const data = feedback.data;

    return (
        <section className="order-4 min-w-0 border-t border-border pt-8" aria-labelledby="system-feedback-heading">
            <div className="mb-6 flex items-center gap-4">
                <span aria-hidden="true" className="text-xs text-muted-foreground">02</span>
                <h2 id="system-feedback-heading" className="text-2xl font-medium tracking-tight rtl:tracking-normal sm:text-3xl">{t("title")}</h2>
            </div>

            {feedback.isLoading ? <p role="status" className="py-6 text-sm text-muted-foreground">{t("loading")}</p> : feedback.error ? (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-4 border border-border p-5">
                    <p className="text-sm text-muted-foreground">{t("loadError")}</p>
                    <button type="button" onClick={() => void feedback.refetch()} disabled={feedback.isFetching} className="min-h-11 px-3 text-sm hover:text-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:opacity-50">{t("retry")}</button>
                </div>
            ) : data ? (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-4 border-y border-border py-4 text-sm">
                    <span className="inline-flex items-center gap-2 text-muted-foreground"><Users aria-hidden="true" className="size-4" />{format.number(data.purchaseCount)} {t("purchases")}</span>
                    <span className="inline-flex items-center gap-2 text-muted-foreground"><Star aria-hidden="true" className="size-4 text-primary" />{t("rating")}: {format.number(data.averageRating)} ({format.number(data.reviewCount)})</span>
                    <button type="button" onClick={() => like.mutate()} disabled={like.isPending} className="inline-flex min-h-11 items-center gap-2 border border-border px-3 text-white hover:border-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:opacity-50"><Heart aria-hidden="true" className="size-4" />{format.number(data.likeCount)} {t("likes")}</button>
                </div>
            ) : null}
            {like.isError ? <p role="alert" className="mt-3 text-sm text-destructive">{t("requestError")}</p> : like.data && !like.data.success ? <p role="alert" className="mt-3 text-sm text-destructive">{t(`errors.${like.data.error}`)}</p> : null}

            <form className="my-8 space-y-5 border border-border bg-card p-5 sm:p-6" onSubmit={(event) => {
                event.preventDefault();
                if (!comment.trim() || review.isPending) return;
                review.mutate({ rating, comment }, { onSuccess: (result) => { if (result.success) setComment(""); } });
            }}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <label className="text-sm" htmlFor={`rating-${systemId}`}>{t("rating")}</label>
                    <select id={`rating-${systemId}`} value={rating} disabled={review.isPending} onChange={(event) => setRating(Number(event.target.value))} className="min-h-11 border border-input bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                        {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{format.number(value)} / {format.number(5)}</option>)}
                    </select>
                </div>
                <div>
                    <label htmlFor={`review-${systemId}`} className="mb-2 block text-sm">{t("commentLabel")}</label>
                    <textarea id={`review-${systemId}`} disabled={review.isPending} value={comment} onChange={(event) => setComment(event.target.value)} placeholder={t("placeholder")} aria-describedby={`review-requirement-${systemId}`} maxLength={2000} rows={4} className="block w-full min-w-0 resize-y border border-input bg-background p-3 text-base leading-7 outline-none placeholder:text-muted-foreground focus:border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50" />
                </div>
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                    <p id={`review-requirement-${systemId}`} className="max-w-sm text-xs leading-6 text-muted-foreground">{t("purchaseRequired")}</p>
                    <AnimatedCta type="submit" disabled={!comment.trim() || review.isPending} isLoading={review.isPending} className="w-full shrink-0 text-base sm:w-auto md:text-base">{t("submit")}</AnimatedCta>
                </div>
                {review.isError ? <p role="alert" className="text-sm text-destructive">{t("requestError")}</p> : review.data && !review.data.success ? <p role="alert" className="text-sm text-destructive">{t(`errors.${review.data.error}`)}</p> : null}
                {review.data?.success && <p role="status" className="text-sm text-muted-foreground">{t("saved")}</p>}
            </form>

            {!feedback.isLoading && !feedback.error && data && data.reviews.length > 0 && (
                <div className="divide-y divide-border">
                    {data.reviews.map((item) => <article key={item.id} className="py-5">
                        <p className="inline-flex items-center gap-2 text-sm"><Star aria-hidden="true" className="size-4 text-primary" />{t("reviewRating", { rating: item.rating })}</p>
                        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{item.comment}</p>
                    </article>)}
                </div>
            )}
        </section>
    );
}
