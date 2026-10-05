import { z } from "zod";

// ============================================================================
// Block Schema Validation
// ============================================================================

export const blockCategorySchema = z.enum([
  "layout",
  "content",
  "form",
  "media",
  "other",
]);

export const blockStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "deprecated",
]);

export const blockPricingModelSchema = z.enum([
  "free",
  "one_time",
  "subscription",
]);

// Field schema definition (matches GraphoodFieldSchema from tenant-site)
export const blockFieldSchema = z.object({
  type: z.enum(["text", "textarea", "number", "color", "select", "array"]),
  label: z.string().min(1).max(100),
  options: z
    .array(
      z.object({
        label: z.string().min(1).max(100),
        value: z.string().min(1).max(100),
      })
    )
    .optional(),
  arrayFields: z.record(z.string(), z.lazy(() => blockFieldSchema)).optional(),
  defaultValue: z.union([z.string(), z.number(), z.array(z.record(z.string(), z.unknown()))]).optional(),
});

// Block schema definition (matches GraphoodBlockSchema)
export const blockSchemaDefinition = z.object({
  type: z.string().min(1).max(100),
  label: z.string().min(1).max(100),
  permissions: z
    .object({
      allowDrag: z.boolean().optional(),
      allowDelete: z.boolean().optional(),
    })
    .optional(),
  fields: z.record(z.string().min(1).max(50), blockFieldSchema).refine(
    (fields) => Object.keys(fields).length <= 100,
    { message: "Maximum 100 fields per block" }
  ),
});

// ============================================================================
// Create Block Input Schema
// ============================================================================

export const createBlockInputSchema = z.object({
  type: z
    .string()
    .min(3, "Type must be at least 3 characters")
    .max(100, "Type must be at most 100 characters")
    .regex(
      /^[A-Za-z][A-Za-z0-9_]*$/,
      "Type must start with a letter and contain only letters, numbers, and underscores"
    ),
  label: z
    .string()
    .min(3, "Label must be at least 3 characters")
    .max(100, "Label must be at most 100 characters"),
  description: z.string().max(2000).optional(),
  category: blockCategorySchema.optional(),
  schema: blockSchemaDefinition,
  default_props: z.record(z.string(), z.unknown()),
  component_code: z.string().max(100000).optional(), // 100KB limit for component code
  preview_url: z.string().url().optional(),
  version: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/, "Version must be in semver format (e.g., 1.0.0)")
    .default("1.0.0"),
  pricing_model: blockPricingModelSchema.default("free"),
  price_cents: z.number().int().min(0).default(0),
  creator_system_id: z.string().uuid().optional(),
});

export type CreateBlockInput = z.infer<typeof createBlockInputSchema>;

// ============================================================================
// Update Block Input Schema
// ============================================================================

export const updateBlockInputSchema = z.object({
  label: z.string().min(3).max(100).optional(),
  description: z.string().max(2000).optional(),
  category: blockCategorySchema.optional(),
  schema: blockSchemaDefinition.optional(),
  default_props: z.record(z.string(), z.unknown()).optional(),
  component_code: z.string().max(100000).optional(),
  preview_url: z.string().url().optional(),
  version: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/, "Version must be in semver format")
    .optional(),
});

export type UpdateBlockInput = z.infer<typeof updateBlockInputSchema>;

// ============================================================================
// Enable Block Input Schema
// ============================================================================

export const enableBlockInputSchema = z.object({
  block_id: z.string().uuid("Invalid block ID"),
  field_overrides: z.record(z.string(), z.unknown()).default({}),
});

export type EnableBlockInput = z.infer<typeof enableBlockInputSchema>;

// ============================================================================
// Block Filter Schema
// ============================================================================

export const blockFilterSchema = z.object({
  category: blockCategorySchema.optional(),
  search: z.string().max(200).optional(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
});

export type BlockFilter = z.infer<typeof blockFilterSchema>;

// ============================================================================
// Block Approval Schema (Admin only)
// ============================================================================

export const blockApprovalInputSchema = z.object({
  block_id: z.string().uuid("Invalid block ID"),
  status: z.enum(["approved", "rejected"]),
  reason: z.string().max(500).optional(), // Rejection reason
});

export type BlockApprovalInput = z.infer<typeof blockApprovalInputSchema>;
