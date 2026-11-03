"use server";

import { z } from "zod";
import { requireUser } from "@/shared/lib/auth/requires/require-user";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { uploadSystemImage } from "@/shared/lib/supabase/services/storage/upload-system-image.service";

const inputSchema = z.object({
    locale: z.enum(["ar", "en"]),
    systemId: z.string().uuid().optional(),
    file: z.instanceof(File),
}).strict();

export async function uploadSystemImageAction(
    locale: "ar" | "en",
    file: File,
    systemId?: string,
) {
    const input = inputSchema.parse({ locale, file, systemId });
    const { user } = await requireUser(input.locale);

    return uploadSystemImage({
        supabase: createAdminClient(),
        userId: user.id,
        systemId: input.systemId,
        file: input.file,
    });
}
