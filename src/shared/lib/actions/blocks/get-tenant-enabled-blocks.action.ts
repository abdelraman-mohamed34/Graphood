"use server";

import { createServerClient } from "@/shared/lib/supabase/server";
import { requireUser } from "@/shared/lib/auth/require-user";
import { requireMembership } from "@/shared/lib/auth/require-membership";
import { getTenantEnabledBlocks } from "@/shared/lib/supabase/services/blocks/tenant-enabled-blocks.service";

/**
 * Get all enabled blocks for a tenant
 * Requires tenant membership
 */
export async function getTenantEnabledBlocksAction(
  tenantSlug: string,
  locale: "ar" | "en" = "en"
) {
  try {
    // Require authenticated user
    const user = await requireUser(locale);

    // Require tenant membership
    const membership = await requireMembership(tenantSlug, locale);

    const supabase = await createServerClient();

    // Get enabled blocks
    const blocks = await getTenantEnabledBlocks(supabase, membership.tenant_id);

    return {
      success: true as const,
      data: blocks,
    };
  } catch (error) {
    console.error("getTenantEnabledBlocksAction error:", error);

    if (error instanceof Error) {
      return {
        success: false as const,
        error: error.message,
      };
    }

    return {
      success: false as const,
      error: locale === "ar"
        ? "فشل تحميل البلوكات المفعّلة"
        : "Failed to load enabled blocks",
    };
  }
}
