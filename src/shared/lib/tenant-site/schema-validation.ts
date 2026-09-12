import { z } from "zod";
import type { GraphoodSiteSchema } from "./schema-types";

const identifierSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z][A-Za-z0-9_-]*$/)
  .refine(
    (value) => !["constructor", "prototype", "__proto__"].includes(value),
    "Reserved identifiers are not allowed.",
  );

const optionSchema = z
  .object({
    label: z.string().trim().min(1).max(120),
    value: z.string().trim().min(1).max(120),
  })
  .strict();

const fieldSchema: z.ZodTypeAny = z.lazy(() =>
  z
    .object({
      type: z.enum(["text", "textarea", "number", "color", "select", "array"]),
      label: z.string().trim().min(1).max(120),
      options: z.array(optionSchema).max(100).optional(),
      arrayFields: z.record(identifierSchema, fieldSchema).optional(),
      defaultValue: z
        .union([
          z.string().max(10_000),
          z.number().finite(),
          z.array(z.record(z.string(), z.unknown())).max(100),
        ])
        .optional(),
    })
    .strict()
    .superRefine((field, context) => {
      if (field.type === "select" && field.options?.length === 0) {
        context.addIssue({
          code: "custom",
          path: ["options"],
          message: "Select fields must define at least one option.",
        });
      }

      if (field.type !== "select" && field.options) {
        context.addIssue({
          code: "custom",
          path: ["options"],
          message: "Only select fields may define options.",
        });
      }

      if (field.type === "array" && (!field.arrayFields || Object.keys(field.arrayFields).length === 0)) {
        context.addIssue({
          code: "custom",
          path: ["arrayFields"],
          message: "Array fields must define at least one nested field.",
        });
      }

      if (field.type !== "array" && field.arrayFields) {
        context.addIssue({
          code: "custom",
          path: ["arrayFields"],
          message: "Only array fields may define nested fields.",
        });
      }
    }),
);

const blockSchema = z
  .object({
    type: identifierSchema,
    label: z.string().trim().min(1).max(120),
    permissions: z
      .object({
        allowDrag: z.boolean().optional(),
        allowDelete: z.boolean().optional(),
      })
      .strict()
      .optional(),
    fields: z
      .record(identifierSchema, fieldSchema)
      .refine((fields) => Object.keys(fields).length <= 100, {
        message: "A block may define at most 100 fields.",
      }),
  })
  .strict();

export const graphoodBlockSchema = blockSchema;
export const graphoodSiteSchema = z
  .array(graphoodBlockSchema)
  .max(100)
  .superRefine((blocks, context) => {
    const blockTypes = new Set<string>();

    blocks.forEach((block, index) => {
      if (blockTypes.has(block.type)) {
        context.addIssue({
          code: "custom",
          path: [index, "type"],
          message: "Block types must be unique.",
        });
      }

      blockTypes.add(block.type);
    });
  });

export const blockSchemaRequestSchema = z
  .object({
    schema: graphoodSiteSchema,
  })
  .strict();

export const defaultGraphoodSiteSchema: GraphoodSiteSchema = [
  {
    type: "HeroSection",
    label: "Hero section",
    permissions: { allowDrag: true, allowDelete: true },
    fields: {
      title: { type: "text", label: "Title", defaultValue: "Welcome to our storefront" },
      subtitle: { type: "text", label: "Subtitle", defaultValue: "A flexible Graphood block" },
      backgroundColor: { type: "color", label: "Background color", defaultValue: "#e5e7eb" },
    },
  },
  {
    type: "FixedBanner",
    label: "Fixed banner",
    permissions: { allowDrag: false, allowDelete: false },
    fields: {
      message: { type: "text", label: "Message", defaultValue: "This banner stays in place" },
      tone: {
        type: "select",
        label: "Tone",
        defaultValue: "info",
        options: [
          { label: "Info", value: "info" },
          { label: "Success", value: "success" },
          { label: "Warning", value: "warning" },
        ],
      },
    },
  },
];

export function parseGraphoodSiteSchema(value: unknown): GraphoodSiteSchema | null {
  const parsed = graphoodSiteSchema.safeParse(value);
  return parsed.success ? (parsed.data as GraphoodSiteSchema) : null;
}

export type ValidatedGraphoodBlockSchema = z.infer<typeof graphoodBlockSchema>;
export type ValidatedGraphoodFieldSchema = z.infer<typeof fieldSchema>;
