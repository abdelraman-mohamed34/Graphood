"use server";

import { enableBlockInputSchema } from "@/shared/lib/schemas/blocks.schema";
import { createServerClient } from "@/shared/lib/supabase/server";
import { requireUser } from "@/shared/lib/auth/require-user";
import { requireMembership } from "@/shared/lib/auth/require-membership";
import { hasPermission } from "@/shared/lib/auth/has-permission";
import { enableBlockForTenant, isBlockEnabledForTenant } from "@/shared/lib/supabase/services/blocks/tenant-enabled-blocks.service";
import { getBlockById } from "@/shared/lib/supabase/services/blocks/blocks.service";

/**
 * Enable a block for a tenant (install from marketplace)
 * Requires tenant.manage permission
 */
export async function enableBlockForTenantAction(
  tenantSlug: string,
  input: unknown,
  locale: "ar" | "en" = "en"
) {
  try {
    // Validate input
    const validatedInput = enableBlockInputSchema.parse(input);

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

    // Verify block exists and is approved
    const block = await getBlockById(supabase, validatedInput.block_id);

    if (!block) {
      return {
        success: false as const,
        error: locale === "ar" ? "البلوك غير موجود" : "Block not found",
        code: "BLOCK_NOT_FOUND",
      };
    }

    if (block.status !== "approved") {
      return {
        success: false as const,
        error: locale === "ar"
          ? "البلوك غير معتمد بعد"
          : "Block is not approved",
        code: "BLOCK_NOT_APPROVED",
      };
    }

    // Check if already enabled
    const isEnabled = await isBlockEnabledForTenant(
      supabase,
      membership.tenant_id,
      validatedInput.block_id
    );

    if (isEnabled) {
      return {
        success: false as const,
        error: locale === "ar"
          ? "البلوك مفعّل بالفعل"
          : "Block is already enabled",
        code: "BLOCK_ALREADY_ENABLED",
      };
    }

    // Enable block
    const enabledBlock = await enableBlockForTenant(supabase, {
      tenant_id: membership.tenant_id,
      block_id: validatedInput.block_id,
      field_overrides: validatedInput.field_overrides,
    });

    return {
      success: true as const,
      data: enabledBlock,
    };
  } catch (error) {
    console.error("enableBlockForTenantAction error:", error);

    if (error instanceof Error) {
      return {
        success: false as const,
        error: error.message,
      };
    }

    return {
      success: false as const,
      error: locale === "ar"
        ? "فشل تفعيل البلوك"
        : "Failed to enable block",
    };
  }
}
