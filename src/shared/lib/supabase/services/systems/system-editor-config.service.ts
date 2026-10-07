import type { SupabaseClient } from "@supabase/supabase-js";
import {
    emptySystemEditorConfig,
    systemEditorConfigSchema,
    type SystemEditorConfig,
} from "@/shared/lib/schemas/system-editor.schema";

export async function getSystemEditorConfig(
    supabase: SupabaseClient,
    systemId: string,
): Promise<SystemEditorConfig> {
    const { data, error } = await supabase
        .from("systems")
        .select("*")
        .eq("id", systemId)
        .single();

    if (error) throw error;

    const editorConfig = (data as unknown as { editor_config?: unknown } | null)?.editor_config;
    const parsed = systemEditorConfigSchema.safeParse(editorConfig);
    return parsed.success ? parsed.data : emptySystemEditorConfig;
}

export async function updateSystemEditorConfig(
    supabase: SupabaseClient,
    systemId: string,
    editorConfig: SystemEditorConfig,
): Promise<void> {
    const { error } = await supabase
        .from("systems")
        .update({
            editor_config: editorConfig,
            updated_at: new Date().toISOString(),
        } as never)
        .eq("id", systemId);

    if (error) throw error;
}
