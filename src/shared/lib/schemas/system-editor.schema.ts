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

export const systemEditorFieldSchema = z.object({
    type: fieldTypeSchema,
    label: z.string().trim().min(1).max(200).optional(),
    options: z.array(optionSchema).max(100).optional(),
    arrayFields: fieldSchema.optional(),
}).passthrough();

export const systemEditorComponentSchema = z.object({
    label: z.string().trim().min(1).max(200).optional(),
    category: z.string().trim().min(1).max(100).optional(),
    fields: z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/), systemEditorFieldSchema).default({}),
    defaultProps: z.record(z.string(), z.unknown()).default({}),
}).strict();

export const systemEditorConfigSchema = z.object({
    version: z.literal(1),
    components: z.record(
        z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/),
        systemEditorComponentSchema,
    ).refine((components) => Object.keys(components).length <= 100, "Too many components"),
}).strict();

export type SystemEditorConfig = z.infer<typeof systemEditorConfigSchema>;

export const emptySystemEditorConfig: SystemEditorConfig = {
    version: 1,
    components: {},
};
