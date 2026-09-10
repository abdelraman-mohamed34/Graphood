"use server";

import { z } from "zod";
import { requireUser } from "@/shared/lib/auth/requires/require-user";
import { requireMembership } from "@/shared/lib/auth/requires/require-membership";
import { hasPermission } from "@/shared/lib/auth/requires/require-permission";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { saveTenantSiteDraft } from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";
import type { TenantSiteDocument } from "@/shared/lib/tenant-site/types";

const inputSchema = z.object({
  tenantSlug: z.string().trim().toLowerCase().min(3).max(100).regex(/^[a-z0-9-]+$/),
  locale: z.enum(["ar", "en"]),
  data: z.record(z.string(), z.unknown()),
}).strict();

function parseDocument(value: Record<string, unknown>): TenantSiteDocument | null {
  if (!Array.isArray(value.content) || !value.root || typeof value.root !== "object") {
    return null;
  }

  if (JSON.stringify(value).length > 750_000) return null;
  return value as unknown as TenantSiteDocument;
}

export async function saveSiteDraftAction(input: unknown) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "The site draft is invalid." } as const;
  }

  const document = parseDocument(parsed.data.data);
  if (!document) {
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
    });

    return { success: true, page } as const;
  } catch (error) {
    console.error("Save tenant site draft action failed", {
      tenantSlug: parsed.data.tenantSlug,
      error,
    });
    return { success: false, message: "The site draft could not be saved." } as const;
  }
}
