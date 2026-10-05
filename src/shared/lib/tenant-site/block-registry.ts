import { createElement, type ChangeEvent, type ComponentType } from "react";
import { z } from "zod";
import type { Config, Field } from "@puckeditor/core";
import { heroBlock } from "./blocks/hero.block";
import { textSectionBlock } from "./blocks/text-section.block";
import { featureGridBlock } from "./blocks/feature-grid.block";
import { callToActionBlock } from "./blocks/call-to-action.block";

/**
 * Single source of truth for a Graphood site block.
 *
 * Every block is defined exactly once, as a `BlockDefinition`. From that one
 * definition we derive:
 *   - the Puck editor field config + defaultProps (`buildPuckConfig`)
 *   - the Zod validation schema used by save/publish actions and the
 *     client-side preview validator (`buildSiteDocumentSchema` in
 *     `site-contract/schema.ts`)
 *   - the actual React component, reused as-is by the Puck canvas and by
 *     the published tenant site renderer
 *
 * See docs/03-site-editor-architecture-audit.md section 5 for the rationale: the
 * previous implementation had five independent representations of "what a
 * block is" that could silently drift from each other. This module
 * collapses them into one.
 *
 * `defineBlock` is generic so block authors get full type inference for
 * `defaultProps` and `Component` props, but the returned `RegisteredBlock`
 * is type-erased (props as `Record<string, unknown>`) so the registry can
 * hold blocks with different concrete prop shapes. Validation of the
 * concrete shapes happens through each block's `propsSchema` at the
 * save/publish boundary, not through TypeScript.
 */

export type BlockFieldKind = "text" | "textarea" | "number" | "color" | "select";

type BaseFieldDef = {
  label: string;
};

export type ScalarFieldDef = BaseFieldDef & {
  kind: "text" | "textarea" | "color";
  zod: z.ZodType<string>;
};

export type NumberFieldDef = BaseFieldDef & {
  kind: "number";
  zod: z.ZodType<number>;
};

export type SelectFieldDef = BaseFieldDef & {
  kind: "select";
  options: ReadonlyArray<{ label: string; value: string }>;
  zod: z.ZodType<string>;
};

export type ArrayFieldDef = BaseFieldDef & {
  kind: "array";
  /** Field descriptors for one item in the array. */
  arrayFields: Record<string, BlockFieldDef>;
  min?: number;
  max?: number;
  defaultItemProps?: Record<string, unknown>;
  getItemSummary?: (item: Record<string, unknown>) => string;
  zod: z.ZodType<unknown[]>;
};

export type BlockFieldDef = ScalarFieldDef | NumberFieldDef | SelectFieldDef | ArrayFieldDef;

export type BlockFieldsDef = Record<string, BlockFieldDef>;

export type InferBlockProps<Fields extends BlockFieldsDef> = {
  [K in keyof Fields]: z.infer<Fields[K]["zod"]>;
};

export type BlockDefinitionInput<Fields extends BlockFieldsDef> = {
  /** Discriminant used as `content[i].type`. Must be unique across the registry. */
  type: string;
  /** Human-readable label shown in the Puck component picker. */
  label: string;
  fields: Fields;
  defaultProps: InferBlockProps<Fields>;
  /** The real component, shared by the editor canvas and the published site. */
  Component: ComponentType<InferBlockProps<Fields> & { id?: string }>;
  permissions?: {
    allowDrag?: boolean;
    allowDelete?: boolean;
  };
};

export type RegisteredBlock = {
  type: string;
  label: string;
  fields: BlockFieldsDef;
  defaultProps: Record<string, unknown>;
  Component: ComponentType<Record<string, unknown>>;
  permissions?: {
    allowDrag?: boolean;
    allowDelete?: boolean;
  };
  /** Zod object schema (`.strict()`) for this block's `props`, derived from `fields`. */
  propsSchema: z.ZodType<Record<string, unknown>>;
};

function buildPropsSchema<Fields extends BlockFieldsDef>(
  fields: Fields,
): z.ZodType<Record<string, unknown>> {
  const shape = Object.fromEntries(
    Object.entries(fields).map(([name, field]) => [name, field.zod]),
  );
  // `id` is reserved: Puck stores the component id in `props.id` and
  // `normalizeTenantSiteDocument` mirrors it there, but it is *not* an
  // authored field — it must pass save/publish validation regardless.
  return z.object({ ...shape, id: z.string().optional() }).strict() as unknown as z.ZodType<
    Record<string, unknown>
  >;
}

/**
 * Defines a block once. Returns a type-erased `RegisteredBlock` carrying
 * everything needed to render it in the editor, validate it on the server,
 * and render it on the published site.
 */
export function defineBlock<Fields extends BlockFieldsDef>(
  def: BlockDefinitionInput<Fields>,
): RegisteredBlock {
  return {
    type: def.type,
    label: def.label,
    fields: def.fields,
    defaultProps: def.defaultProps as Record<string, unknown>,
    Component: def.Component as unknown as ComponentType<Record<string, unknown>>,
    permissions: def.permissions,
    propsSchema: buildPropsSchema(def.fields),
  };
}

function toPuckField(field: BlockFieldDef): Field {
  if (field.kind === "select") {
    return {
      type: "select",
      label: field.label,
      options: field.options as Array<{ label: string; value: string }>,
    };
  }

  if (field.kind === "array") {
    return {
      type: "array",
      label: field.label,
      arrayFields: Object.fromEntries(
        Object.entries(field.arrayFields).map(([name, nested]) => [name, toPuckField(nested)]),
      ),
      min: field.min,
      max: field.max,
      defaultItemProps: field.defaultItemProps,
      getItemSummary: field.getItemSummary as never,
    } as Field;
  }

  if (field.kind === "color") {
    return {
      type: "custom",
      label: field.label,
      render: ({ value, onChange, id, readOnly }) =>
        createElement("input", {
          id,
          type: "color",
          value: typeof value === "string" ? value : "#000000",
          disabled: readOnly,
          onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value),
          style: { width: "100%", height: 36, cursor: readOnly ? "default" : "pointer" },
        }),
    } as Field;
  }

  return {
    type: field.kind,
    label: field.label,
  } as Field;
}

/**
 * The full set of blocks Graphood ships. Adding a new block type means
 * adding one file that calls `defineBlock(...)` and appending it here —
 * nothing else needs to change for it to show up correctly in the editor
 * canvas, pass validation, and render on the published site.
 */
export const blockRegistry: ReadonlyArray<RegisteredBlock> = [
  heroBlock,
  textSectionBlock,
  featureGridBlock,
  callToActionBlock,
];

/** Looks up a registered block by its `type` discriminant. */
export function getRegisteredBlock(type: string): RegisteredBlock | undefined {
  return blockRegistry.find((block) => block.type === type);
}

/**
 * Builds a Puck `Config` restricted to the given block types (typically the
 * set enabled for a tenant). This is what the editor canvas renders — real
 * components, not a debug placeholder.
 */
export function buildPuckConfig(enabledTypes?: readonly string[]): Config {
  const blocks = enabledTypes
    ? blockRegistry.filter((block) => enabledTypes.includes(block.type))
    : blockRegistry;

  const components = Object.fromEntries(
    blocks.map((block) => [
      block.type,
      {
        label: block.label,
        fields: Object.fromEntries(
          Object.entries(block.fields).map(([name, field]) => [name, toPuckField(field)]),
        ),
        defaultProps: block.defaultProps,
        permissions: {
          drag: block.permissions?.allowDrag ?? true,
          delete: block.permissions?.allowDelete ?? true,
        },
        render: (props: Record<string, unknown>) =>
          createElement(block.Component, props),
      },
    ]),
  );

  return { components } as unknown as Config;
}
