"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getSystemFeedbackAction, saveSystemReviewAction, toggleSystemLikeAction } from "@/shared/lib/actions/systems/system-feedback.actions";
import { mutationKeys, queryKeys } from "@/shared/lib/query";

export function useSystemFeedback(systemId: string) {
    const queryClient = useQueryClient();
    const feedbackKey = queryKeys.systems.feedback(systemId);
    const invalidate = () => queryClient.invalidateQueries({ queryKey: feedbackKey });
    const feedback = useQuery({ queryKey: feedbackKey, queryFn: () => getSystemFeedbackAction(systemId), enabled: Boolean(systemId) });
    const review = useMutation({
        mutationKey: mutationKeys.systems.review(systemId),
        mutationFn: ({ rating, comment }: { rating: number; comment: string }) => saveSystemReviewAction({ systemId, rating, comment }),
        onSuccess: (result) => { if (result.success) return invalidate(); },
    });
    const like = useMutation({
        mutationKey: mutationKeys.systems.like(systemId),
        mutationFn: () => toggleSystemLikeAction(systemId),
        onSuccess: (result) => { if (result.success) return invalidate(); },
    });
    return { feedback, review, like };
}
