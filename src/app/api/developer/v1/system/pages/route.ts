import { withSystemOwnerContext } from "@/shared/lib/api/developer/with-system-owner-context";
import {
    developerJson,
    developerJsonError,
} from "@/shared/lib/api/developer/response";
import { DeveloperApiErrorCodes } from "@/shared/lib/api/developer/errors";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import {
    getSystemPagesStructure,
    updateSystemPagesStructure,
} from "@/shared/lib/supabase/services/systems/system-pages.service";
import { systemPagesStructureSchema } from "@/shared/lib/schemas/system-pages.schema";

/**
 * GET /api/developer/v1/system/pages
 * Get system pages structure (system-level, no tenant required)
 */
export const GET = withSystemOwnerContext(async (context) => {
    try {
        const supabase = createAdminClient();

        const pagesStructure = await getSystemPagesStructure(
            supabase,
            context.systemId
        );

        return developerJson({
            pages: pagesStructure,
        });
    } catch (error) {
        console.error("Developer API: Get system pages error:", error);
        return developerJsonError(
            DeveloperApiErrorCodes.INTERNAL_ERROR,
            "Failed to fetch system pages",
            500
        );
    }
});

/**
 * PUT /api/developer/v1/system/pages
 * Update system pages structure (system-level, no tenant required)
 * Only system owner can update
 */
export const PUT = withSystemOwnerContext(async (context, request) => {
    try {
        const supabase = createAdminClient();

        // Parse and validate request body
        const body = await request.json();
        const parsed = systemPagesStructureSchema.safeParse(body.pages);

        if (!parsed.success) {
            return developerJsonError(
                DeveloperApiErrorCodes.VALIDATION_ERROR,
                `Invalid pages structure: ${parsed.error.issues.map((e: any) => e.message).join(", ")}`,
                400
            );
        }

        // Update pages structure
        await updateSystemPagesStructure(
            supabase,
            context.systemId,
            parsed.data
        );

        return developerJson({
            success: true,
            message: "System pages structure updated successfully",
            pages: parsed.data,
        });
    } catch (error) {
        console.error("Developer API: Update system pages error:", error);
        return developerJsonError(
            DeveloperApiErrorCodes.INTERNAL_ERROR,
            "Failed to update system pages",
            500
        );
    }
});
