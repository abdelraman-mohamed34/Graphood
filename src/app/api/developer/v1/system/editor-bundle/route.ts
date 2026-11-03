import { z } from "zod";
import { withSystemOwnerContext } from "@/shared/lib/api/developer/with-system-owner-context";
import { developerJson, developerJsonError } from "@/shared/lib/api/developer/response";
import { DeveloperApiErrorCodes } from "@/shared/lib/api/developer/errors";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import {
    getSystemEditorBundleSignedUrl,
    registerSystemEditorBundle,
    uploadSystemEditorBundle,
} from "@/shared/lib/supabase/services/storage/system-editor-bundle.service";
import { systemEditorBundleRegistrationSchema } from "@/shared/lib/schemas/system-editor.schema";

export const runtime = "nodejs";

const uploadMetadataSchema = systemEditorBundleRegistrationSchema.extend({
    // Uploads may omit the path; the server then derives a tenant-safe,
    // immutable path from the authenticated system id and version.
    storagePath: systemEditorBundleRegistrationSchema.shape.storagePath.optional(),
});

function validationMessage(error: z.ZodError): string {
    return error.issues.map((issue) => issue.message).join(", ");
}

/**
 * GET /api/developer/v1/system/editor-bundle
 *
 * Returns a short-lived URL for the currently registered bundle. This endpoint
 * is owner/API-key protected; the dashboard can use the same server service
 * when a tenant editor needs a signed URL.
 */
export const GET = withSystemOwnerContext(async (context) => {
    try {
        const result = await getSystemEditorBundleSignedUrl(createAdminClient(), context.systemId);
        return developerJson({
            editorBundle: result.runtime,
            bundleUrl: result.url,
            cssUrls: result.cssUrls,
        });
    } catch (error) {
        if (error instanceof Error && error.message === "bundleNotConfigured") {
            return developerJsonError(DeveloperApiErrorCodes.RESOURCE_NOT_FOUND, "Editor bundle is not configured", 404);
        }
        console.error("Developer API: Get editor bundle error:", error);
        return developerJsonError(DeveloperApiErrorCodes.INTERNAL_ERROR, "Failed to fetch editor bundle", 500);
    }
});

/**
 * POST /api/developer/v1/system/editor-bundle
 *
 * Accepts multipart/form-data (`file` + `metadata`) and uploads the immutable
 * bundle with the service-role client. A JSON body can instead register a
 * bundle that the caller uploaded to the private `system-bundles` bucket.
 */
export const POST = withSystemOwnerContext(async (context, request) => {
    try {
        const supabase = createAdminClient();
        const contentType = request.headers.get("content-type") ?? "";

        if (contentType.toLowerCase().includes("multipart/form-data")) {
            const form = await request.formData();
            const file = form.get("file");
            if (!(file instanceof File)) {
                return developerJsonError(DeveloperApiErrorCodes.VALIDATION_ERROR, "A JavaScript bundle file is required", 400);
            }

            const metadataValue = form.get("metadata");
            let metadata: unknown = metadataValue;
            if (typeof metadataValue === "string") {
                try {
                    metadata = JSON.parse(metadataValue);
                } catch {
                    return developerJsonError(DeveloperApiErrorCodes.VALIDATION_ERROR, "metadata must be valid JSON", 400);
                }
            }

            const parsed = uploadMetadataSchema.safeParse(metadata);
            if (!parsed.success) {
                return developerJsonError(DeveloperApiErrorCodes.VALIDATION_ERROR, validationMessage(parsed.error), 400);
            }

            const cssFiles = form.getAll("cssFiles").filter((value): value is File => value instanceof File);
            const runtime = await uploadSystemEditorBundle(
                supabase,
                context.systemId,
                file,
                parsed.data,
                cssFiles.map((cssFile) => ({ file: cssFile })),
            );
            return developerJson({ editorBundle: runtime }, { status: 201 });
        }

        const body: unknown = await request.json();
        const candidate = typeof body === "object" && body !== null
            ? "editorBundle" in body
                ? body.editorBundle
                : "runtime" in body
                    ? body.runtime
                    : body
            : body;
        const parsed = systemEditorBundleRegistrationSchema.safeParse(candidate);
        if (!parsed.success) {
            return developerJsonError(DeveloperApiErrorCodes.VALIDATION_ERROR, validationMessage(parsed.error), 400);
        }

        const runtime = await registerSystemEditorBundle(supabase, context.systemId, parsed.data);
        return developerJson({ editorBundle: runtime });
    } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (["invalidType", "invalidStylesheet", "tooLarge", "invalidBundlePath", "bundleNotFound", "stylesheetNotFound", "integrityMismatch", "integrityRequired"].includes(message)) {
            return developerJsonError(DeveloperApiErrorCodes.INVALID_RESOURCE, `Invalid editor bundle: ${message}`, 400);
        }
        if (message.toLowerCase().includes("duplicate") || message.toLowerCase().includes("already exists")) {
            return developerJsonError(DeveloperApiErrorCodes.INVALID_RESOURCE, "That bundle version already exists", 409);
        }
        console.error("Developer API: Upload/register editor bundle error:", error);
        return developerJsonError(DeveloperApiErrorCodes.INTERNAL_ERROR, "Failed to store editor bundle", 500);
    }
});

