import { withSystemOwnerContext } from "@/shared/lib/api/developer/with-system-owner-context";
import { developerJson, developerJsonError } from "@/shared/lib/api/developer/response";
import { DeveloperApiErrorCodes } from "@/shared/lib/api/developer/errors";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import {
    getSystemEditorConfig,
    updateSystemEditorConfig,
} from "@/shared/lib/supabase/services/systems/system-editor-config.service";
import { systemEditorConfigSchema } from "@/shared/lib/schemas/system-editor.schema";

export const GET = withSystemOwnerContext(async (context) => {
    try {
        const config = await getSystemEditorConfig(createAdminClient(), context.systemId);
        return developerJson({ config });
    } catch (error) {
        console.error("Developer API: Get system editor config error:", error);
        return developerJsonError(
            DeveloperApiErrorCodes.INTERNAL_ERROR,
            "Failed to fetch system editor config",
            500,
        );
    }
});

async function update(request: Request, systemId: string) {
    const body: unknown = await request.json();
    const candidate = typeof body === "object" && body !== null && "config" in body
        ? body.config
        : body;
    const parsed = systemEditorConfigSchema.safeParse(candidate);

    if (!parsed.success) {
        return developerJsonError(
            DeveloperApiErrorCodes.VALIDATION_ERROR,
            `Invalid editor config: ${parsed.error.issues.map((issue) => issue.message).join(", ")}`,
            400,
        );
    }

    await updateSystemEditorConfig(createAdminClient(), systemId, parsed.data);
    return developerJson({ success: true, config: parsed.data });
}

export const PUT = withSystemOwnerContext(async (context, request) => {
    try {
        return await update(request, context.systemId);
    } catch (error) {
        console.error("Developer API: Update system editor config error:", error);
        return developerJsonError(
            DeveloperApiErrorCodes.INTERNAL_ERROR,
            "Failed to update system editor config",
            500,
        );
    }
});

export const POST = PUT;
