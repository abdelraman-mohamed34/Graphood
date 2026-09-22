"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  isPreviewMessageV1,
  PREVIEW_PROTOCOL_VERSION,
  type PreviewMessageV1,
} from "@/shared/lib/site-contract/protocol";
import type { SiteDocumentV1 } from "@/shared/lib/site-contract/document";
import {
  normalizeTenantSiteDocument,
  type TenantSiteDocument,
} from "@/shared/lib/tenant-site/types";

type SiteEditorProps = {
  locale: "ar" | "en";
  tenantSlug: string;
  initialData: TenantSiteDocument;
  schema: GraphoodSiteSchema;
  initialRevision: number;
  previewUrl: string | null;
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

function createToken(prefix: string) {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return `${prefix}-${cryptoApi.randomUUID()}`;
  const bytes = new Uint8Array(16);
  cryptoApi?.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

function getOrigin(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

export default function SiteEditor({
  locale,
  tenantSlug,
  initialData,
  schema,
  initialRevision,
  previewUrl,
}: SiteEditorProps) {
  const [data, setData] = useState<TenantSiteDocument>(() =>
    normalizeTenantSiteDocument(initialData),
  );
  const [isPublishing, setIsPublishing] = useState(false);
  const [revision, setRevision] = useState(initialRevision);
  const [previewState, setPreviewState] = useState<"waiting" | "ready" | "error">("waiting");
  const draftTimerRef = useRef<number | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const revisionRef = useRef(initialRevision);
  const sessionIdRef = useRef(createToken("graphood-preview-session"));
  const nonceRef = useRef(createToken("graphood-preview-nonce"));
  const latestDataRef = useRef<TenantSiteDocument>(normalizeTenantSiteDocument(initialData));
  const t = useTranslations("dashboard.siteEditor");
  const siteUrl = getTenantSiteUrl(tenantSlug);
  const expectedPreviewOrigin = useMemo(() => getOrigin(previewUrl), [previewUrl]);
  const puckConfig = buildPuckConfigFromSchema(schema);

  const saveDraft = useCallback(async (draft: TenantSiteDocument) => {
    try {
      const result = await saveSiteDraftAction({
        tenantSlug,
        locale,
        data: draft,
        revision: revisionRef.current,
      });
      if (result.success) {
        revisionRef.current = result.page.revision;
        setRevision(result.page.revision);
      }
      if (!result.success) {
        console.error("Tenant site draft save failed", { tenantSlug, message: result.message });
      }
      return result;
    } catch (error) {
      console.error("Tenant site draft save request failed", { tenantSlug, error });
      return { success: false as const, message: "The site draft could not be saved." };
    }
  }, [locale, tenantSlug]);

  const postPreviewMessage = useCallback((message: PreviewMessageV1) => {
    const frame = iframeRef.current;
    if (!frame?.contentWindow || !expectedPreviewOrigin) return false;
    frame.contentWindow.postMessage(message, expectedPreviewOrigin);
    return true;
  }, [expectedPreviewOrigin]);

  const buildPreviewContext = useCallback((document: TenantSiteDocument) => ({
    tenantSlug,
    pagePath: "/",
    sessionId: sessionIdRef.current,
    nonce: nonceRef.current,
    revision: revisionRef.current,
    document: document as SiteDocumentV1,
  }), [tenantSlug]);

  const sendPreviewUpdate = useCallback((document: TenantSiteDocument) => {
    postPreviewMessage({
      version: PREVIEW_PROTOCOL_VERSION,
      type: "DOCUMENT_UPDATE",
      payload: buildPreviewContext(document),
    });
  }, [buildPreviewContext, postPreviewMessage]);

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

      const result = await publishSiteAction({ tenantSlug, locale, revision: saved.page.revision });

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

  const handlePreviewLoad = useCallback(() => {
    setPreviewState("waiting");
    postPreviewMessage({
      version: PREVIEW_PROTOCOL_VERSION,
      type: "PREVIEW_INIT",
      payload: buildPreviewContext(latestDataRef.current),
    });
  }, [buildPreviewContext, postPreviewMessage]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent<unknown>) => {
      if (!expectedPreviewOrigin || event.origin !== expectedPreviewOrigin) return;
      if (event.source !== iframeRef.current?.contentWindow || !isPreviewMessageV1(event.data)) return;

      const message = event.data;
      if (
        message.payload.tenantSlug !== tenantSlug ||
        message.payload.sessionId !== sessionIdRef.current ||
        message.payload.nonce !== nonceRef.current
      ) return;

      if (message.payload.revision < revisionRef.current) return;

      if (message.type === "ACK") {
        setPreviewState("ready");
      } else if (message.type === "ERROR") {
        console.error("Tenant preview reported an error", message.payload);
        setPreviewState("error");
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [expectedPreviewOrigin, tenantSlug]);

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

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.8fr)]">
        <Puck<Config>
          key={tenantSlug}
          config={puckConfig}
          data={data as Data}
          iframe={{ enabled: false }}
          onChange={(nextData) => {
            const normalized = normalizeTenantSiteDocument(nextData as TenantSiteDocument);
            setData(normalized);
            sendPreviewUpdate(normalized);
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
        <aside className="flex min-h-0 flex-col border-s bg-muted/20">
          <div className="flex h-10 shrink-0 items-center justify-between border-b px-3 text-xs">
            <span className="font-medium">Live preview</span>
            <span className={previewState === "error" ? "text-destructive" : "text-muted-foreground"}>
              {previewState === "ready" ? "Connected" : previewState === "error" ? "Preview error" : "Connecting"} · v{revision}
            </span>
          </div>
          {previewUrl && expectedPreviewOrigin ? (
            <iframe
              ref={iframeRef}
              title={`${tenantSlug} live preview`}
              src={previewUrl}
              onLoad={handlePreviewLoad}
              className="min-h-0 flex-1 border-0 bg-white"
              sandbox="allow-same-origin allow-scripts"
            />
          ) : (
            <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
              No approved preview target is configured for this tenant.
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
