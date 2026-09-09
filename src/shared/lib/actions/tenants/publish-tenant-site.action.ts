"use server";

import { z } from "zod";
import { requireUser } from "../../auth/requires/require-user";
import { requireMembership } from "../../auth/requires/require-membership";
import { hasPermission } from "../../auth/requires/require-permission";
import { getTenantBySlug } from "../../supabase/services/tenants/get-tenant-by-slug.service";
import { upsertTenantSitePage } from "../../supabase/services/tenants/tenant-site-page.service";
import { createAdminClient } from "../../supabase/admin";
import type { TenantSiteDocument } from "../../tenant-site/types";

const inputSchema = z.object({
  tenantSlug: z.string().trim().toLowerCase().min(3).max(100).regex(/^[a-z0-9-]+$/),
  locale: z.enum(["ar", "en"]),
  data: z.record(z.string(), z.unknown()),
});

function parseDocument(value: Record<string, unknown>): TenantSiteDocument | null {
  if (!Array.isArray(value.content) || !value.root || typeof value.root !== "object") {
    return null;
  }

  const serialized = JSON.stringify(value);
  if (serialized.length > 750_000) return null;
  return value as unknown as TenantSiteDocument;
}

export async function publishTenantSiteAction(input: unknown) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "The site design is invalid." } as const;
  }

  const document = parseDocument(parsed.data.data);
  if (!document) {
    return { success: false, message: "The site design is invalid or too large." } as const;
  }

  try {
    const { user, supabase } = await requireUser(parsed.data.locale);
    const tenant = await getTenantBySlug(supabase, parsed.data.tenantSlug);
    if (!tenant) return { success: false, message: "Tenant not found." } as const;

    const membership = await requireMembership({
      supabase,
      tenantSlug: parsed.data.tenantSlug,
      userId: user.id,
      redirectTo: `/${parsed.data.locale}/workspaces?error=unauthorized`,
    });

    if (tenant.id !== membership.tenant_id || !hasPermission(membership, "tenant.manage")) {
      return { success: false, message: "You do not have permission to edit this site." } as const;
    }

    const page = await upsertTenantSitePage(createAdminClient(), {
      tenantId: membership.tenant_id,
      userId: user.id,
      data: document,
    });

    return { success: true, page, message: "Site published successfully." } as const;
  } catch (error) {
    console.error("Publish tenant site action failed", {
      tenantSlug: parsed.data.tenantSlug,
      error,
    });
    return { success: false, message: "The site could not be published." } as const;
  }
}
