"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireUser } from "@/shared/lib/auth/requires/require-user";
import { requireMembership } from "@/shared/lib/auth/requires/require-membership";
import { hasPermission } from "@/shared/lib/auth/requires/require-permission";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import {
  getTenantSitePage,
  publishTenantSiteDraft,
  StaleTenantSiteDraftError,
} from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";
import { parseSiteDocumentV1 } from "@/shared/lib/site-contract/schema";
import { scheduleGraphoodPublishWebhook } from "@/shared/lib/webhooks/graphood-publish-webhook";
import { recordPublish } from "@/shared/lib/observability/visual-builder-telemetry";

const inputSchema = z.object({
  tenantSlug: z.string().trim().toLowerCase().min(3).max(100).regex(/^[a-z0-9-]+$/),
  locale: z.enum(["ar", "en"]),
  revision: z.number().int().nonnegative().optional(),
  pagePath: z.string().startsWith("/").max(2_048).default("/"),
}).strict();

export async function publishSiteAction(input: unknown) {
  const startedAt = performance.now();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "The publish request is invalid." } as const;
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
      return { success: false, message: "You do not have permission to publish this site." } as const;
    }

    const admin = createAdminClient();
    const current = await getTenantSitePage(admin, membership.tenant_id);
    if (!current) {
      return { success: false, message: "Save a site draft before publishing." } as const;
    }

    try {
      parseSiteDocumentV1(current.draft_data);
    } catch {
      return { success: false, message: "The saved site draft is invalid." } as const;
    }

    const page = await publishTenantSiteDraft(admin, {
      tenantId: membership.tenant_id,
      userId: user.id,
      expectedRevision: parsed.data.revision,
    });
    if (!page) {
      return { success: false, message: "Save a site draft before publishing." } as const;
    }

    revalidatePath(`/api/tenants/${parsed.data.tenantSlug}/site`);
    after(() => scheduleGraphoodPublishWebhook({
        tenantSlug: parsed.data.tenantSlug,
        pagePath: parsed.data.pagePath,
        publishedRevision: page.revision,
        publishedAt: page.published_at ?? new Date().toISOString(),
      }));
    recordPublish({ tenantSlug: parsed.data.tenantSlug, latencyMs: Math.round(performance.now() - startedAt), outcome: "success", revision: page.revision });
    return { success: true, page, message: "Site published successfully." } as const;
  } catch (error) {
    if (error instanceof StaleTenantSiteDraftError) {
      recordPublish({ tenantSlug: parsed.data.tenantSlug, latencyMs: Math.round(performance.now() - startedAt), outcome: "stale", revision: error.currentRevision });
      return {
        success: false,
        code: error.code,
        currentRevision: error.currentRevision,
        message: error.message,
      } as const;
    }
    recordPublish({ tenantSlug: parsed.data.tenantSlug, latencyMs: Math.round(performance.now() - startedAt), outcome: "failure" });
    console.error("Publish tenant site action failed", {
      tenantSlug: parsed.data.tenantSlug,
      error,
    });
    return { success: false, message: "The site could not be published." } as const;
  }
}
