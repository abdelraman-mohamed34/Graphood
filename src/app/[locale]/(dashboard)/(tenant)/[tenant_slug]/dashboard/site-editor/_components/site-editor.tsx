"use client";

import { useRef, useState, type ReactNode } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { Puck, usePuck, type Config, type Data } from "@puckeditor/core";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { publishTenantSiteAction } from "@/shared/lib/actions/tenants/publish-tenant-site.action";
import { tenantSiteConfig } from "@/shared/lib/tenant-site/config";
import {
  normalizeTenantSiteDocument,
  type TenantSiteDocument,
} from "@/shared/lib/tenant-site/types";

type SiteEditorProps = {
  locale: "ar" | "en";
  tenantSlug: string;
  initialData: TenantSiteDocument;
};

type PreviewMessage = {
  type: "PUCK_PREVIEW_UPDATE";
  data: Data;
};

function getTenantSiteUrl(tenantSlug: string) {
  const configuredDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "graphood.com")
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
  const isLocalhost =
    process.env.NODE_ENV === "development" ||
    configuredDomain === "localhost" ||
    configuredDomain.startsWith("localhost:");
  const rootDomain = isLocalhost ? "localhost:3000" : configuredDomain;
  return `${isLocalhost ? "http" : "https"}://${tenantSlug}.${rootDomain}`;
}

function PuckHeaderActions({
  children,
  siteUrl,
  isPublishing,
  openSiteLabel,
}: {
  children: ReactNode;
  siteUrl: string;
  isPublishing: boolean;
  openSiteLabel: string;
}) {
  const { appState } = usePuck();

  return (
    <>
      {children}
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isPublishing || !appState}
        onClick={() => window.open(siteUrl, "_blank", "noopener,noreferrer")}
      >
        <ExternalLink />
        {openSiteLabel}
      </Button>
    </>
  );
}

export default function SiteEditor({ locale, tenantSlug, initialData }: SiteEditorProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const latestDataRef = useRef<Data>(initialData as Data);
  const [data, setData] = useState<TenantSiteDocument>(() =>
    normalizeTenantSiteDocument(initialData),
  );
  const [isPublishing, setIsPublishing] = useState(false);
  const t = useTranslations("dashboard.siteEditor");
  const siteUrl = getTenantSiteUrl(tenantSlug);
  const previewOrigin = new URL(siteUrl).origin;

  const sendPreviewUpdate = (nextData: Data) => {
    latestDataRef.current = nextData;
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: "PUCK_PREVIEW_UPDATE",
        data: nextData,
      } satisfies PreviewMessage,
      previewOrigin,
    );
  };

  const publish = async (nextData: Data) => {
    const normalizedData = normalizeTenantSiteDocument(nextData as TenantSiteDocument);
    setData(normalizedData);
    setIsPublishing(true);

    try {
      const result = await publishTenantSiteAction({
        tenantSlug,
        locale,
        data: normalizedData,
      });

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
    <div className="flex min-h-screen w-full flex-col bg-background">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold">{t("title")}</h1>
          <p className="truncate text-xs text-muted-foreground">{siteUrl}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isPublishing && (
            <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
          )}
          <Button
            type="button"
            variant="outline"
            disabled={isPublishing}
            onClick={() => window.open(siteUrl, "_blank", "noopener,noreferrer")}
          >
            <ExternalLink />
            {t("openSite")}
          </Button>
        </div>
      </div>

      <div className="grid min-h-[calc(100vh-65px)] flex-1 grid-cols-1 lg:grid-cols-2">
        <section className="min-h-[70vh] border-b lg:border-b-0 lg:border-e" aria-label={t("tenantSite")}>
          <Puck<Config>
            config={tenantSiteConfig as unknown as Config}
            data={data as Data}
            onChange={(nextData) => {
              setData(normalizeTenantSiteDocument(nextData as TenantSiteDocument));
              sendPreviewUpdate(nextData);
            }}
            onPublish={publish}
            metadata={{ tenantSlug, siteUrl }}
            headerTitle={t("tenantSite")}
            headerPath={siteUrl}
            permissions={{
              drag: true,
              edit: true,
              delete: true,
              duplicate: true,
            }}
            dnd={{ behavior: "static", disableOutlineDrag: true }}
            overrides={{
              headerActions: ({ children }) => (
                <PuckHeaderActions
                  siteUrl={siteUrl}
                  isPublishing={isPublishing}
                  openSiteLabel={t("openSite")}
                >
                  {children}
                </PuckHeaderActions>
              ),
              outline: () => <></>,
            }}
          />
        </section>

        <section className="min-h-[70vh] bg-muted/20" aria-label={t("tenantSite")}>
          <iframe
            ref={iframeRef}
            src={siteUrl}
            title={t("tenantSite")}
            className="h-full min-h-[70vh] w-full border-0 bg-background"
            onLoad={() => sendPreviewUpdate(latestDataRef.current)}
          />
        </section>
      </div>
    </div>
  );
}
