"use client";

import { useState } from "react";
import { Heart, MessageSquare, Star, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getSystemFeedbackAction, saveSystemReviewAction, toggleSystemLikeAction } from "@/shared/lib/actions/systems/system-feedback.actions";

export default function SystemFeedback({ systemId }: { systemId: string }) {
  const t = useTranslations("marketplace.details.feedback");
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const feedback = useQuery({ queryKey: ["systems", systemId, "feedback"], queryFn: () => getSystemFeedbackAction(systemId) });
  const review = useMutation({ mutationFn: () => saveSystemReviewAction({ systemId, rating, comment }), onSuccess: () => { setComment(""); queryClient.invalidateQueries({ queryKey: ["systems", systemId, "feedback"] }); } });
  const like = useMutation({ mutationFn: () => toggleSystemLikeAction(systemId), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["systems", systemId, "feedback"] }) });
  const data = feedback.data;

  return (
    <section className="mt-8 space-y-6 rounded border border-border bg-card p-6" aria-labelledby="system-feedback-heading">
      <div className="flex flex-wrap items-center gap-5">
        <h2 id="system-feedback-heading" className="text-lg font-semibold">{t("title")}</h2>
        <span className="inline-flex items-center gap-1 text-sm text-muted-foreground"><Users className="size-4" />{data?.purchaseCount ?? 0} {t("purchases")}</span>
        <span className="inline-flex items-center gap-1 text-sm text-muted-foreground"><Star className="size-4" />{data?.averageRating ?? 0} ({data?.reviewCount ?? 0})</span>
        <Button type="button" variant="outline" size="sm" onClick={() => like.mutate()} disabled={like.isPending}><Heart className="me-1 size-4" />{data?.likeCount ?? 0} {t("likes")}</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-start">
        <label className="text-sm font-medium" htmlFor={`rating-${systemId}`}>{t("rating")}</label>
        <select id={`rating-${systemId}`} value={rating} onChange={(event) => setRating(Number(event.target.value))} className="h-10 rounded border bg-background px-3 text-sm">
          {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} / 5</option>)}
        </select>
        <span className="sr-only">{t("purchaseRequired")}</span>
        <Textarea className="sm:col-span-2" value={comment} onChange={(event) => setComment(event.target.value)} placeholder={t("placeholder")} maxLength={2000} />
        <Button type="button" onClick={() => review.mutate()} disabled={!comment.trim() || review.isPending}>{t("submit")}</Button>
      </div>
      {review.data && !review.data.success ? <p className="text-sm text-destructive">{t(`errors.${review.data.error}`)}</p> : null}
      <div className="space-y-4">
        {(data?.reviews ?? []).map((item) => <article key={item.id} className="border-t pt-4"><div className="flex items-center gap-2 text-sm"><Star className="size-4" />{item.rating}/5</div><p className="mt-1 text-sm text-muted-foreground">{item.comment}</p></article>)}
        {!data?.reviews?.length ? <p className="text-sm text-muted-foreground"><MessageSquare className="me-2 inline size-4" />{t("empty")}</p> : null}
      </div>
    </section>
  );
}
