"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { SquarePlus } from "lucide-react";

export function CreateWorkspaceCard() {
    const t = useTranslations("dashboard.welcome");

    return (
        <Link
            href="/marketplace"
            className="group flex min-h-[196px] h-full w-full flex-col justify-between border border-dashed border-border bg-transparent p-5 text-start transition-colors duration-300 hover:border-primary/60 hover:bg-primary/[0.04] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
            <div className="flex w-full items-center justify-start">
                <div className="border border-primary/30 bg-primary/10 p-2.5 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                    <SquarePlus className="size-4 stroke-[2]" />
                </div>
            </div>

            <div className="w-full space-y-2">
                <h2 className="text-base font-medium transition-colors group-hover:text-primary">
                    {t("createWorkspaceTitle")}
                </h2>

                <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">
                    {t("createWorkspaceDesc")}
                </p>
            </div>
        </Link>
    );
}
