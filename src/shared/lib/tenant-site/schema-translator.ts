import { createElement, type ChangeEvent, type ReactElement } from "react";
import type { Config, Field } from "@puckeditor/core";
import type {
  GraphoodFieldSchema,
  GraphoodSiteSchema,
} from "./schema-types";

type DynamicProps = Record<string, unknown>;

function buildField(field: GraphoodFieldSchema): Field {
  if (field.type === "array") {
    return {
      type: "array",
      label: field.label,
      arrayFields: Object.fromEntries(
        Object.entries(field.arrayFields ?? {}).map(([name, nestedField]) => [name, buildField(nestedField)]),
      ),
    } as Field;
  }

  if (field.type === "select") {
    return {
      type: "select",
      label: field.label,
      options: field.options ?? [],
    };
  }

  if (field.type === "color") {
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
    type: field.type,
    label: field.label,
  } as Field;
}

function getDefaultProps(fields: GraphoodSiteSchema[number]["fields"]): DynamicProps {
  return Object.fromEntries(
    Object.entries(fields).map(([name, field]) => [
      name,
      field.defaultValue ??
        (field.type === "number"
          ? 0
          : field.type === "color"
            ? "#000000"
            : field.type === "array"
              ? []
              : ""),
    ]),
  );
}

function renderValue(value: unknown): ReactElement {
  if (typeof value === "string" && /^#[0-9a-f]{3,8}$/i.test(value)) {
    return createElement(
      "span",
      { style: { display: "inline-flex", alignItems: "center", gap: 8 } },
      createElement("span", {
        "aria-hidden": true,
        style: { width: 16, height: 16, borderRadius: 3, backgroundColor: value, border: "1px solid currentColor" },
      }),
      value,
    );
  }

  const text = typeof value === "string" ? value : JSON.stringify(value);
  return createElement("span", null, text || "—");
}

function renderBlock(label: string, props: DynamicProps): ReactElement {
  return createElement(
    "section",
    {
      style: {
        padding: 24,
        border: "1px solid #d1d5db",
        borderRadius: 8,
        background: "#ffffff",
        color: "#111827",
      },
    },
    createElement("h2", { style: { margin: "0 0 16px", fontSize: 20, fontWeight: 700 } }, label),
    createElement(
      "dl",
      { style: { display: "grid", gap: 10, margin: 0 } },
      ...Object.entries(props).map(([name, value]) =>
        createElement(
          "div",
          { key: name, style: { display: "grid", gap: 2 } },
          createElement("dt", { style: { fontSize: 12, fontWeight: 600, color: "#6b7280" } }, name),
          createElement("dd", { style: { margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, renderValue(value)),
        ),
      ),
    ),
  );
}

export function buildPuckConfigFromSchema(schema: GraphoodSiteSchema): Config {
  const components = Object.fromEntries(
    schema.map((block) => [
      block.type,
      {
        label: block.label,
        fields: Object.fromEntries(
          Object.entries(block.fields).map(([name, field]) => [name, buildField(field)]),
        ),
        defaultProps: getDefaultProps(block.fields),
        permissions: {
          drag: block.permissions?.allowDrag ?? true,
          delete: block.permissions?.allowDelete ?? true,
        },
        render: (props: DynamicProps) => renderBlock(block.label, props),
      },
    ]),
  );

  return { components } as unknown as Config;
}
