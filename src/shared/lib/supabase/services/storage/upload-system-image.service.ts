import type { SupabaseClient } from "@supabase/supabase-js";

export const SYSTEM_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const SYSTEM_IMAGE_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/avif",
] as const;

export type SystemImageUploadError = "invalidType" | "tooLarge" | "unauthenticated" | "uploadFailed";

type UploadSystemImageProps = {
    supabase: SupabaseClient;
    userId: string;
    systemId?: string;
    file: File;
};

export async function uploadSystemImage({ supabase, userId, systemId, file }: UploadSystemImageProps): Promise<string> {
    if (!SYSTEM_IMAGE_MIME_TYPES.includes(file.type as (typeof SYSTEM_IMAGE_MIME_TYPES)[number])) {
        throw new Error("invalidType" satisfies SystemImageUploadError);
    }
    if (file.size > SYSTEM_IMAGE_MAX_BYTES) {
        throw new Error("tooLarge" satisfies SystemImageUploadError);
    }

    if (systemId) {
        const { data: system, error } = await supabase
            .from("systems")
            .select("owner_id")
            .eq("id", systemId)
            .maybeSingle();
        if (error || system?.owner_id !== userId) throw new Error("unauthenticated" satisfies SystemImageUploadError);
    }

    const prefix = systemId ?? `pending/${userId}`;
    const { data: existing, error: listError } = await supabase.storage
        .from("system-media")
        .list(prefix, { limit: 21 });
    if (listError) throw new Error("uploadFailed" satisfies SystemImageUploadError);
    if ((existing?.length ?? 0) >= 20) throw new Error("uploadFailed" satisfies SystemImageUploadError);

    const extension = ({
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/avif": "avif",
    } as const)[file.type as "image/jpeg" | "image/png" | "image/webp" | "image/avif"];
    const path = `${prefix}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from("system-media").upload(path, file, {
        cacheControl: "31536000",
        contentType: file.type,
        upsert: false,
    });

    if (error) throw new Error("uploadFailed" satisfies SystemImageUploadError);
    return supabase.storage.from("system-media").getPublicUrl(path).data.publicUrl;
}
