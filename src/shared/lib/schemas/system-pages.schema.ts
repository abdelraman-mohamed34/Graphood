import { z } from "zod";

/**
 * Schema for a single system page definition
 */
export const systemPageSchema = z.object({
    path: z
        .string()
        .regex(/^\/[a-z0-9/_-]*$/, "Path must start with / and contain only lowercase letters, numbers, hyphens, underscores, and slashes")
        .max(200, "Path must be at most 200 characters"),
    title: z
        .string()
        .min(1, "Title is required")
        .max(100, "Title must be at most 100 characters"),
    defaultContent: z
        .object({
            content: z.array(z.any()),
            root: z.any(),
            zones: z.any().optional(),
        })
        .default({ content: [], root: {} }),
});

/**
 * Schema for system pages structure array
 */
export const systemPagesStructureSchema = z
    .array(systemPageSchema)
    .min(1, "At least one page (home page) is required")
    .refine(
        (pages) => pages.some((page) => page.path === "/"),
        "Home page (/) is required"
    )
    .refine(
        (pages) => {
            const paths = pages.map((p) => p.path);
            return new Set(paths).size === paths.length;
        },
        "Duplicate paths are not allowed"
    );

export type SystemPage = z.infer<typeof systemPageSchema>;
export type SystemPagesStructure = z.infer<typeof systemPagesStructureSchema>;
