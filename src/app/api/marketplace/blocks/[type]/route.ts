import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/shared/lib/supabase/server";
import { getBlockByType } from "@/shared/lib/supabase/services/blocks/blocks.service";

/**
 * GET /api/marketplace/blocks/[type]
 * Get a specific approved block by type
 * Public endpoint
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { type: string } }
) {
  try {
    const supabase = await createServerClient();
    const block = await getBlockByType(supabase, params.type);

    if (!block) {
      return NextResponse.json(
        {
          success: false,
          error: "Block not found",
          code: "BLOCK_NOT_FOUND",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: block,
    });
  } catch (error) {
    console.error("GET /api/marketplace/blocks/[type] error:", error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to get block",
      },
      { status: 500 }
    );
  }
}
