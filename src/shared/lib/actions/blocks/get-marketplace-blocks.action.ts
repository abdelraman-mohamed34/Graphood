"use server";

import { createServerClient } from "@/shared/lib/supabase/server";
import { getApprovedBlocks, searchBlocks } from "@/shared/lib/supabase/services/blocks/blocks.service";
import { blockFilterSchema } from "@/shared/lib/schemas/blocks.schema";

/**
 * Get approved blocks from the marketplace
 * Public access (no auth required)
 */
export async function getMarketplaceBlocksAction(
  input?: unknown,
  locale: "ar" | "en" = "en"
) {
  try {
    // Validate and provide defaults
    const filters = input ? blockFilterSchema.parse(input) : blockFilterSchema.parse({});

    const supabase = await createServerClient();

    // If search term provided, use search
    if (filters.search) {
      const blocks = await searchBlocks(supabase, filters.search, {
        limit: filters.limit,
        offset: filters.offset,
      });

      return {
        success: true as const,
        data: blocks,
      };
    }

    // Otherwise, get all approved blocks with optional category filter
    const blocks = await getApprovedBlocks(supabase, {
      category: filters.category,
      limit: filters.limit,
      offset: filters.offset,
    });

    return {
      success: true as const,
      data: blocks,
    };
  } catch (error) {
    console.error("getMarketplaceBlocksAction error:", error);

    if (error instanceof Error) {
      return {
        success: false as const,
        error: error.message,
      };
    }

    return {
      success: false as const,
      error: locale === "ar"
        ? "فشل تحميل البلوكات"
        : "Failed to load blocks",
    };
  }
}
