"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { Puck, type Config, type Data } from "@puckeditor/core";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { publishSiteAction } from "@/shared/lib/actions/tenants/publish-site.action";
import { saveSiteDraftAction } from "@/shared/lib/actions/tenants/save-site-draft.action";
import { buildPuckConfigFromSchema } from "@/shared/lib/tenant-site/schema-translator";
import type { GraphoodSiteSchema } from "@/shared/lib/tenant-site/schema-types";
import {
  normalizeTenantSiteDocument,
  type TenantSiteDocument,
} from "@/shared/lib/tenant-site/types";

type SiteEditorProps = {
  locale: "ar" | "en";
  tenantSlug: string;
  initialData: TenantSiteDocument;
  schema: GraphoodSiteSchema;
};

function getTenantSiteUrl(tenantSlug: string) {
  if (process.env.NODE_ENV === "development") {
    return `http://${tenantSlug}.localhost:3000`;
  }

  const configuredDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "graphood.com")
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
  return `https://${tenantSlug}.${configuredDomain}`;
}

export default function SiteEditor({ locale, tenantSlug, initialData, schema }: SiteEditorProps) {
  const [data, setData] = useState<TenantSiteDocument>(() =>
    normalizeTenantSiteDocument(initialData),
  );
  const [isPublishing, setIsPublishing] = useState(false);
  const draftTimerRef = useRef<number | null>(null);
  const latestDataRef = useRef<TenantSiteDocument>(normalizeTenantSiteDocument(initialData));
  const t = useTranslations("dashboard.siteEditor");
  const siteUrl = getTenantSiteUrl(tenantSlug);
  const puckConfig = buildPuckConfigFromSchema(schema);

  const saveDraft = useCallback(async (draft: TenantSiteDocument) => {
    try {
      const result = await saveSiteDraftAction({ tenantSlug, locale, data: draft });
      if (!result.success) {
        console.error("Tenant site draft save failed", { tenantSlug, message: result.message });
      }
      return result;
    } catch (error) {
      console.error("Tenant site draft save request failed", { tenantSlug, error });
      return { success: false as const, message: "The site draft could not be saved." };
    }
  }, [locale, tenantSlug]);

  const clearDraftTimer = useCallback(() => {
    if (draftTimerRef.current) {
      window.clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearDraftTimer(), [clearDraftTimer]);

  const queueDraftSave = useCallback((draft: TenantSiteDocument) => {
    latestDataRef.current = draft;
    clearDraftTimer();
    draftTimerRef.current = window.setTimeout(() => {
      draftTimerRef.current = null;
      void saveDraft(latestDataRef.current);
    }, 1000);
  }, [clearDraftTimer, saveDraft]);

  const publish = async (nextData: Data) => {
    const normalizedData = normalizeTenantSiteDocument(nextData as TenantSiteDocument);
    setData(normalizedData);
    latestDataRef.current = normalizedData;
    clearDraftTimer();
    setIsPublishing(true);

    try {
      const saved = await saveDraft(normalizedData);
      if (!saved.success) {
        toast.error(saved.message);
        return;
      }

      const result = await publishSiteAction({ tenantSlug, locale });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
    } catch {
      toast.error(t("publishError"));
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <main className="flex h-screen w-full flex-col overflow-hidden bg-background">
      {/* Top Navbar */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b px-4 bg-card z-10">
        <div className="min-w-0 flex items-center gap-2">
          <h1 className="truncate text-sm font-semibold">{t("title")}</h1>
          <span className="text-muted-foreground">|</span>
          <p className="truncate text-xs text-muted-foreground">{siteUrl}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isPublishing && (
            <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isPublishing}
            onClick={() => window.open(siteUrl, "_blank", "noopener,noreferrer")}
          >
            <ExternalLink className="size-4 ms-1" />
            {t("openSite")}
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <Puck<Config>
          key={tenantSlug}
          config={puckConfig}
          data={data as Data}
          iframe={{ enabled: false }}
          onChange={(nextData) => {
            const normalized = normalizeTenantSiteDocument(nextData as TenantSiteDocument);
            setData(normalized);
            queueDraftSave(normalized);
          }}
          onPublish={publish}
          metadata={{ tenantSlug, siteUrl }}
          permissions={{
            drag: true,
            edit: true,
            delete: true,
            duplicate: true,
          }}
          overrides={
            {
              outline: () => null,
            } as never
          }
        />
      </div>
    </main>
  );
}
