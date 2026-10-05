"use server";

import { createServerClient } from "@/shared/lib/supabase/server";
import { requireUser } from "@/shared/lib/auth/require-user";
import { requireMembership } from "@/shared/lib/auth/require-membership";
import { hasPermission } from "@/shared/lib/auth/has-permission";
import { disableBlockForTenant } from "@/shared/lib/supabase/services/blocks/tenant-enabled-blocks.service";

/**
 * Disable a block for a tenant (uninstall)
 * Requires tenant.manage permission
 */
export async function disableBlockForTenantAction(
  tenantSlug: string,
  blockId: string,
  locale: "ar" | "en" = "en"
) {
  try {
    // Require authenticated user
    const user = await requireUser(locale);

    // Require tenant membership and check permission
    const membership = await requireMembership(tenantSlug, locale);

    if (!hasPermission(membership, "tenant.manage")) {
      return {
        success: false as const,
        error: locale === "ar"
          ? "ليس لديك صلاحية لإدارة البلوكات"
          : "You don't have permission to manage blocks",
        code: "PERMISSION_DENIED",
      };
    }

    const supabase = await createServerClient();

    // Disable block
    await disableBlockForTenant(supabase, membership.tenant_id, blockId);

    return {
      success: true as const,
      data: { block_id: blockId },
    };
  } catch (error) {
    console.error("disableBlockForTenantAction error:", error);

    if (error instanceof Error) {
      return {
        success: false as const,
        error: error.message,
      };
    }

    return {
      success: false as const,
      error: locale === "ar"
        ? "فشل تعطيل البلوك"
        : "Failed to disable block",
    };
  }
}
