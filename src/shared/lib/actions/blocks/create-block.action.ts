"use server";

import { createBlockInputSchema } from "@/shared/lib/schemas/blocks.schema";
import { createServerClient } from "@/shared/lib/supabase/server";
import { requireUser } from "@/shared/lib/auth/require-user";
import { createBlock } from "@/shared/lib/supabase/services/blocks/blocks.service";

/**
 * Create a new block (Creator API)
 * Block starts with 'pending' status and requires admin approval
 */
export async function createBlockAction(
  input: unknown,
  locale: "ar" | "en" = "en"
) {
  try {
    // Validate input
    const validatedInput = createBlockInputSchema.parse(input);

    // Require authenticated user
    const user = await requireUser(locale);

    // Create server client
    const supabase = await createServerClient();

    // Create block with creator_id
    const block = await createBlock(supabase, {
      ...validatedInput,
      creator_id: user.id,
      status: "pending", // Always start as pending
    });

    return {
      success: true as const,
      data: block,
    };
  } catch (error) {
    console.error("createBlockAction error:", error);

    if (error instanceof Error) {
      // Handle unique constraint violation (duplicate block type)
      if (error.message.includes("duplicate key value")) {
        return {
          success: false as const,
          error: locale === "ar"
            ? "نوع البلوك موجود بالفعل"
            : "Block type already exists",
          code: "DUPLICATE_BLOCK_TYPE",
        };
      }

      return {
        success: false as const,
        error: error.message,
      };
    }

    return {
      success: false as const,
      error: locale === "ar"
        ? "فشل إنشاء البلوك"
        : "Failed to create block",
    };
  }
}
