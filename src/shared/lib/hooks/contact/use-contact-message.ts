"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { submitContactAction } from "@/shared/lib/actions/contact/submit-contact.action";
import { mutationKeys } from "@/shared/lib/query";
import type { ContactInput } from "@/shared/lib/schemas/contact.schema";

export function useContactMessage() {
    const t = useTranslations("contactUs");
    return useMutation({
        mutationKey: mutationKeys.contact.submit(),
        mutationFn: (values: ContactInput) => submitContactAction(values),
        retry: false,
        onSuccess: (result) => {
            if (result.success) toast.success(t("success"));
            else toast.error(t(result.code === "INVALID" ? "validation" : "error"));
        },
        onError: () => toast.error(t("error")),
    });
}
