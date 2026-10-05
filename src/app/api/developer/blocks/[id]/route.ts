import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/shared/lib/supabase/server";
import { withDeveloperContext } from "@/shared/lib/api/with-developer-context";
import { updateBlockInputSchema } from "@/shared/lib/schemas/blocks.schema";
import {
  getBlockById,
  updateBlock,
  deleteBlock,
} from "@/shared/lib/supabase/services/blocks/blocks.service";

/**
 * GET /api/developer/blocks/[id]
 * Get a specific block
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return withDeveloperContext(req, async (context) => {
    try {
      const supabase = await createServerClient();
      const block = await getBlockById(supabase, params.id);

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

      // Verify ownership
      if (block.creator_id !== context.apiKey.profile_id) {
        return NextResponse.json(
          {
            success: false,
            error: "You don't own this block",
            code: "PERMISSION_DENIED",
          },
          { status: 403 }
        );
      }

      return NextResponse.json({
        success: true,
        data: block,
      });
    } catch (error) {
      console.error("GET /api/developer/blocks/[id] error:", error);

      return NextResponse.json(
        {
          success: false,
          error: error instanceof Error ? error.message : "Failed to get block",
        },
        { status: 500 }
      );
    }
  });
}

/**
 * PUT /api/developer/blocks/[id]
 * Update a pending block
 * Only pending blocks can be updated by creator
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return withDeveloperContext(req, async (context) => {
    try {
      const supabase = await createServerClient();

      // Get existing block
      const existingBlock = await getBlockById(supabase, params.id);

      if (!existingBlock) {
        return NextResponse.json(
          {
            success: false,
            error: "Block not found",
            code: "BLOCK_NOT_FOUND",
          },
          { status: 404 }
        );
      }

      // Verify ownership
      if (existingBlock.creator_id !== context.apiKey.profile_id) {
        return NextResponse.json(
          {
            success: false,
            error: "You don't own this block",
            code: "PERMISSION_DENIED",
          },
          { status: 403 }
        );
      }

      // Only pending blocks can be updated
      if (existingBlock.status !== "pending") {
        return NextResponse.json(
          {
            success: false,
            error: "Only pending blocks can be updated",
            code: "BLOCK_NOT_PENDING",
          },
          { status: 400 }
        );
      }

      const body = await req.json();
      const validatedInput = updateBlockInputSchema.parse(body);

      // Update block
      const updatedBlock = await updateBlock(
        supabase,
        params.id,
        validatedInput
      );

      return NextResponse.json({
        success: true,
        data: updatedBlock,
      });
    } catch (error) {
      console.error("PUT /api/developer/blocks/[id] error:", error);

      if (error instanceof Error) {
        if (error.name === "ZodError") {
          return NextResponse.json(
            {
              success: false,
              error: "Invalid input",
              details: error.message,
            },
            { status: 400 }
          );
        }

        return NextResponse.json(
          {
            success: false,
            error: error.message,
          },
          { status: 400 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          error: "Failed to update block",
        },
        { status: 500 }
      );
    }
  }, {
    requiredEntitlement: "blocks.create",
  });
}

/**
 * DELETE /api/developer/blocks/[id]
 * Delete a pending block
 * Only pending blocks can be deleted
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return withDeveloperContext(req, async (context) => {
    try {
      const supabase = await createServerClient();

      // Get existing block
      const existingBlock = await getBlockById(supabase, params.id);

      if (!existingBlock) {
        return NextResponse.json(
          {
            success: false,
            error: "Block not found",
            code: "BLOCK_NOT_FOUND",
          },
          { status: 404 }
        );
      }

      // Verify ownership
      if (existingBlock.creator_id !== context.apiKey.profile_id) {
        return NextResponse.json(
          {
            success: false,
            error: "You don't own this block",
            code: "PERMISSION_DENIED",
          },
          { status: 403 }
        );
      }

      // Only pending blocks can be deleted
      if (existingBlock.status !== "pending") {
        return NextResponse.json(
          {
            success: false,
            error: "Only pending blocks can be deleted",
            code: "BLOCK_NOT_PENDING",
          },
          { status: 400 }
        );
      }

      // Delete block
      await deleteBlock(supabase, params.id);

      return NextResponse.json({
        success: true,
        data: { id: params.id },
      });
    } catch (error) {
      console.error("DELETE /api/developer/blocks/[id] error:", error);

      return NextResponse.json(
        {
          success: false,
          error: error instanceof Error ? error.message : "Failed to delete block",
        },
        { status: 500 }
      );
    }
  }, {
    requiredEntitlement: "blocks.create",
  });
}
