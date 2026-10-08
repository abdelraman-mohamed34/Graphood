import { z } from "zod";

const fieldTypeSchema = z.enum([
    "text",
    "textarea",
    "number",
    "select",
    "radio",
    "array",
    "object",
]);

const optionSchema = z.object({
    label: z.string().trim().min(1).max(200),
    value: z.union([z.string(), z.number(), z.boolean()]),
}).strict();

const fieldSchema: z.ZodType<Record<string, unknown>> = z.record(z.string(), z.unknown());

/**
 * Runtime metadata for a trusted editor bundle published by a system.
 *
 * The bundle itself is kept in Supabase Storage.  Only an immutable storage
 * path and the compatibility/integrity metadata are persisted in
 * `systems.editor_config`.
 */
export const systemEditorBundleRuntimeSchema = z.object({
    apiVersion: z.literal(1),
    kind: z.literal("esm"),
    storagePath: z.string()
        .trim()
        .min(1)
        .max(500)
        .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, "Invalid bundle storage path")
        .refine((path) => !path.includes(".."), "Invalid bundle storage path"),
    version: z.string()
        .trim()
        .min(1)
        .max(64)
        .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "Invalid bundle version"),
    puckVersion: z.string().trim().min(1).max(32),
    exportName: z.string()
        .trim()
        .min(1)
        .max(100)
        .regex(/^[A-Za-z_$][A-Za-z0-9_$]*$/, "Invalid bundle export name"),
    globalName: z.string()
        .trim()
        .min(1)
        .max(150)
        .regex(/^[A-Za-z_$][A-Za-z0-9_$.]*$/, "Invalid bundle global name"),
    integrity: z.string()
        .trim()
        .regex(/^sha256-[A-Za-z0-9+/]+={0,2}$/, "Invalid SHA-256 integrity")
        .optional(),
    cssPaths: z.array(
        z.string()
            .trim()
            .min(1)
            .max(500)
            .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/)
            .refine((path) => !path.includes("..")),
    ).max(20).default([]),
}).strict();

export const systemEditorBundleRegistrationSchema = systemEditorBundleRuntimeSchema
    .omit({ kind: true });

export const systemEditorFieldSchema = z.object({
    type: fieldTypeSchema,
    label: z.string().trim().min(1).max(200).optional(),
    options: z.array(optionSchema).max(100).optional(),
    arrayFields: fieldSchema.optional(),
}).passthrough();

export const systemEditorComponentSchema = z.object({
    label: z.string().trim().min(1).max(200).optional(),
    category: z.string().trim().min(1).max(100).optional(),
    zones: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
    fields: z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/), systemEditorFieldSchema).default({}),
    defaultProps: z.record(z.string(), z.unknown()).default({}),
}).strict();

export const systemEditorConfigSchema = z.object({
    version: z.literal(1),
    editorBundle: systemEditorBundleRuntimeSchema.optional(),
    components: z.record(
        z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/),
        systemEditorComponentSchema,
    ).refine((components) => Object.keys(components).length <= 100, "Too many components"),
}).strict();

export type SystemEditorConfig = z.infer<typeof systemEditorConfigSchema>;
export type SystemEditorComponent = z.infer<typeof systemEditorComponentSchema>;
export type SystemEditorBundleRuntime = z.infer<typeof systemEditorBundleRuntimeSchema>;

export const emptySystemEditorConfig: SystemEditorConfig = {
    version: 1,
    components: {},
};
