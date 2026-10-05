import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/shared/lib/supabase/server";
import { withDeveloperContext } from "@/shared/lib/api/with-developer-context";
import { createBlockInputSchema } from "@/shared/lib/schemas/blocks.schema";
import {
  createBlock,
  getBlocksByCreator
} from "@/shared/lib/supabase/services/blocks/blocks.service";

/**
 * POST /api/developer/blocks
 * Create a new block (Creator API)
 *
 * Requires:
 * - Valid API key
 * - Active subscription
 * - API entitlement for 'blocks.create'
 */
export async function POST(req: NextRequest) {
  return withDeveloperContext(req, async (context) => {
    try {
      const body = await req.json();

      // Validate input
      const validatedInput = createBlockInputSchema.parse(body);

      const supabase = await createServerClient();

      // Create block with creator info from API context
      const block = await createBlock(supabase, {
        ...validatedInput,
        creator_id: context.apiKey.profile_id,
        creator_system_id: context.tenant.system_id,
        status: "pending", // Always start as pending
      });

      return NextResponse.json(
        {
          success: true,
          data: block,
        },
        { status: 201 }
      );
    } catch (error) {
      console.error("POST /api/developer/blocks error:", error);

      if (error instanceof Error) {
        // Handle unique constraint violation
        if (error.message.includes("duplicate key value")) {
          return NextResponse.json(
            {
              success: false,
              error: "Block type already exists",
              code: "DUPLICATE_BLOCK_TYPE",
            },
            { status: 409 }
          );
        }

        // Handle validation errors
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
          error: "Failed to create block",
        },
        { status: 500 }
      );
    }
  }, {
    requiredEntitlement: "blocks.create",
  });
}

/**
 * GET /api/developer/blocks
 * List blocks created by this API key's owner
 *
 * Requires:
 * - Valid API key
 * - Active subscription
 */
export async function GET(req: NextRequest) {
  return withDeveloperContext(req, async (context) => {
    try {
      const supabase = await createServerClient();

      // Get blocks created by this profile
      const blocks = await getBlocksByCreator(
        supabase,
        context.apiKey.profile_id
      );

      return NextResponse.json({
        success: true,
        data: blocks,
      });
    } catch (error) {
      console.error("GET /api/developer/blocks error:", error);

      if (error instanceof Error) {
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
          error: "Failed to list blocks",
        },
        { status: 500 }
      );
    }
  });
}
