import "server-only";

import { after } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/shared/lib/supabase/admin";

const configSchema = z.object({
  systemId: z.string().uuid(),
  siteUrl: z.string().url().refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname));
  }),
  secret: z.string().regex(/^[A-Za-z0-9_-]{32,128}$/),
});

/** Notify the configured Clinics deployment after a committed change. */
export function scheduleClinicsAdminSync(tenantId: string) {
  if (!process.env.CLINICS_SITE_URL) return;
  const parsed = configSchema.safeParse({
    systemId: process.env.CLINICS_SYSTEM_ID,
    siteUrl: process.env.CLINICS_SITE_URL,
    secret: process.env.GRAPHOOD_ADMIN_SYNC_SECRET,
  });
  if (!parsed.success) {
    console.error("Clinics admin sync configuration is invalid");
    return;
  }

  after(async () => {
    const { systemId, siteUrl, secret } = parsed.data;
    const endpoint = new URL("/api/internal/graphood-admins/sync", siteUrl);
    for (const delay of [0, 1_000, 4_000]) {
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
      try {
        const { data: tenant, error } = await createAdminClient()
          .from("tenants")
          .select("slug")
          .eq("id", tenantId)
          .eq("system_id", systemId)
          .maybeSingle();
        if (error) throw error;
        if (!tenant?.slug) return;
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
          body: JSON.stringify({ tenantId, tenantSlug: tenant.slug }),
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(15_000),
        });
        if (response.ok) return;
        if (response.status < 500 && response.status !== 429) {
          console.error("Clinics admin sync rejected", { status: response.status });
          return;
        }
      } catch {
        // Retry delivery without blocking the completed purchase or membership change.
      }
    }
    console.error("Clinics admin sync delivery failed after retries", { tenantId });
  });
}
