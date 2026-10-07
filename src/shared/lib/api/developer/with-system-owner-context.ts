import { DeveloperApiErrorCodes } from "@/shared/lib/api/developer/errors";
import { developerJsonError } from "@/shared/lib/api/developer/response";
import { verifyApiKeyAction } from "@/shared/lib/actions/developer/api-key/verify-api-key.action";
import { createAdminClient } from "@/shared/lib/supabase/admin";

type SystemOwnerHandler = (
    context: { systemId: string; ownerId: string },
    request: Request
) => Response | Promise<Response>;

/**
 * Middleware for system-level operations (no tenant required)
 * Verifies API key belongs to system owner
 */
export function withSystemOwnerContext(handler: SystemOwnerHandler) {
    return async function (request: Request): Promise<Response> {
        try {
            const authorization = request.headers.get("Authorization");

            if (!authorization) {
                return developerJsonError(
                    DeveloperApiErrorCodes.INVALID_API_KEY,
                    "Authorization header is required",
                    401
                );
            }

            if (!authorization.startsWith("Bearer ")) {
                return developerJsonError(
                    DeveloperApiErrorCodes.INVALID_API_KEY,
                    "Invalid authorization scheme",
                    401
                );
            }

            const apiKey = authorization.slice(7).trim();

            // Verify API key
            let apiKeyContext;
            try {
                apiKeyContext = await verifyApiKeyAction(apiKey);
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "INVALID_API_KEY";
                return developerJsonError(
                    errorMessage as typeof DeveloperApiErrorCodes[keyof typeof DeveloperApiErrorCodes],
                    "Invalid or expired API key",
                    401
                );
            }

            const supabase = createAdminClient();

            const supabase = createAdminClient();

            // Verify system exists and belongs to owner
            const { data: systemData, error: systemError } = await supabase
                .from("systems")
                .select("id, owner_id")
                .eq("id", apiKeyContext.systemId)
                .single();

            if (systemError || !systemData) {
                return developerJsonError(
                    DeveloperApiErrorCodes.SYSTEM_NOT_FOUND,
                    "System not found",
                    404
                );
            }

            if (systemData.owner_id !== apiKeyContext.systemOwnerId) {
                return developerJsonError(
                    DeveloperApiErrorCodes.FORBIDDEN,
                    "You are not the system owner",
                    403
                );
            }

            return handler(
                {
                    systemId: apiKeyContext.systemId,
                    ownerId: apiKeyContext.systemOwnerId,
                },
                request
            );
        } catch (error) {
            console.error("System owner context error:", error);
            return developerJsonError(
                DeveloperApiErrorCodes.INTERNAL_ERROR,
                "Internal server error",
                500
            );
        }
    };
}
