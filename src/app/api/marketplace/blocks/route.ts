import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/shared/lib/supabase/server";
import { getApprovedBlocks, searchBlocks } from "@/shared/lib/supabase/services/blocks/blocks.service";

/**
 * GET /api/marketplace/blocks
 * Public endpoint to browse approved blocks
 *
 * Query params:
 * - category: filter by category
 * - search: search by label/description
 * - limit: results per page (default: 20, max: 100)
 * - offset: pagination offset (default: 0)
 */
export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const category = searchParams.get("category");
    const search = searchParams.get("search");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
    const offset = parseInt(searchParams.get("offset") || "0");

    const supabase = await createServerClient();

    let blocks;

    if (search) {
      // Search by label or description
      blocks = await searchBlocks(supabase, search, { limit, offset });
    } else {
      // Get all approved blocks with optional category filter
      blocks = await getApprovedBlocks(supabase, {
        category: category || undefined,
        limit,
        offset,
      });
    }

    return NextResponse.json({
      success: true,
      data: blocks,
      meta: {
        limit,
        offset,
        count: blocks.length,
      },
    });
  } catch (error) {
    console.error("GET /api/marketplace/blocks error:", error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to load blocks",
      },
      { status: 500 }
    );
  }
}
