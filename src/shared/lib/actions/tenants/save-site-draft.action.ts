"use server";

import { z } from "zod";
import { requireUser } from "@/shared/lib/auth/requires/require-user";
import { requireMembership } from "@/shared/lib/auth/requires/require-membership";
import { hasPermission } from "@/shared/lib/auth/requires/require-permission";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { saveTenantSiteDraft } from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";
import { StaleTenantSiteDraftError } from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";
import { parseSiteDocumentV1 } from "@/shared/lib/site-contract/schema";
import type { TenantSiteDocument } from "@/shared/lib/tenant-site/types";
import { recordDraftSave } from "@/shared/lib/observability/visual-builder-telemetry";

const inputSchema = z.object({
  tenantSlug: z.string().trim().toLowerCase().min(3).max(100).regex(/^[a-z0-9-]+$/),
  locale: z.enum(["ar", "en"]),
  data: z.record(z.string(), z.unknown()),
  revision: z.number().int().nonnegative(),
}).strict();

export async function saveSiteDraftAction(input: unknown) {
  const startedAt = performance.now();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "The site draft is invalid." } as const;
  }

  let document: TenantSiteDocument;
  try {
    if (JSON.stringify(parsed.data.data).length > 750_000) throw new Error("too-large");
    document = parseSiteDocumentV1(parsed.data.data) as TenantSiteDocument;
  } catch {
    return { success: false, message: "The site draft is invalid or too large." } as const;
  }

  try {
    const { user, supabase } = await requireUser(parsed.data.locale);
    const membership = await requireMembership({
      supabase,
      tenantSlug: parsed.data.tenantSlug,
      userId: user.id,
      redirectTo: `/${parsed.data.locale}/workspaces?error=unauthorized`,
    });

    if (!hasPermission(membership, "tenant.manage")) {
      return { success: false, message: "You do not have permission to edit this site." } as const;
    }

    const page = await saveTenantSiteDraft(createAdminClient(), {
      tenantId: membership.tenant_id,
      userId: user.id,
      data: document,
      expectedRevision: parsed.data.revision,
    });

    recordDraftSave({ tenantSlug: parsed.data.tenantSlug, latencyMs: Math.round(performance.now() - startedAt), outcome: "success", revision: page.revision });
    return { success: true, page } as const;
  } catch (error) {
    if (error instanceof StaleTenantSiteDraftError) {
      recordDraftSave({ tenantSlug: parsed.data.tenantSlug, latencyMs: Math.round(performance.now() - startedAt), outcome: "stale", revision: error.currentRevision });
      return {
        success: false,
        code: error.code,
        currentRevision: error.currentRevision,
        message: error.message,
      } as const;
    }
    recordDraftSave({ tenantSlug: parsed.data.tenantSlug, latencyMs: Math.round(performance.now() - startedAt), outcome: "failure" });
    console.error("Save tenant site draft action failed", {
      tenantSlug: parsed.data.tenantSlug,
      error,
    });
    return { success: false, message: "The site draft could not be saved." } as const;
  }
}
