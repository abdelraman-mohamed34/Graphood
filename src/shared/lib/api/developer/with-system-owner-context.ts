import { DeveloperApiErrorCodes } from "@/shared/lib/api/developer/errors";
import { developerJsonError } from "@/shared/lib/api/developer/response";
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
            const supabase = createAdminClient();

            // Get API key details
            const { data: apiKeyData, error: apiKeyError } = await supabase
                .from("api_keys")
                .select("id, system_id, system_owner_id, status")
                .eq("key_hash", apiKey)
                .single();

            if (apiKeyError || !apiKeyData) {
                return developerJsonError(
                    DeveloperApiErrorCodes.INVALID_API_KEY,
                    "Invalid API key",
                    401
                );
            }

            if (apiKeyData.status !== "ACTIVE") {
                return developerJsonError(
                    DeveloperApiErrorCodes.API_KEY_DISABLED,
                    "API key is disabled",
                    401
                );
            }

            if (!apiKeyData.system_id || !apiKeyData.system_owner_id) {
                return developerJsonError(
                    DeveloperApiErrorCodes.INVALID_API_KEY,
                    "API key is not associated with a system",
                    401
                );
            }

            // Verify system exists and belongs to owner
            const { data: systemData, error: systemError } = await supabase
                .from("systems")
                .select("id, owner_id")
                .eq("id", apiKeyData.system_id)
                .single();

            if (systemError || !systemData) {
                return developerJsonError(
                    DeveloperApiErrorCodes.SYSTEM_NOT_FOUND,
                    "System not found",
                    404
                );
            }

            if (systemData.owner_id !== apiKeyData.system_owner_id) {
                return developerJsonError(
                    DeveloperApiErrorCodes.FORBIDDEN,
                    "You are not the system owner",
                    403
                );
            }

            return handler(
                {
                    systemId: apiKeyData.system_id,
                    ownerId: apiKeyData.system_owner_id,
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
