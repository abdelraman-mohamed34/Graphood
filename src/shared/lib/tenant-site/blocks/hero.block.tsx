import { z } from "zod";
import { defineBlock } from "../block-registry";

const buttonClassName =
  "inline-flex items-center justify-center rounded-md bg-black px-5 py-3 text-sm font-semibold text-white transition hover:opacity-80";

const colorValue = z
  .string()
  .trim()
  .regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i, "Must be a hex color like #111827");

export const heroBlock = defineBlock({
  type: "Hero",
  label: "Hero",
  fields: {
    eyebrow: { kind: "text", label: "Eyebrow", zod: z.string().trim().max(120) },
    title: { kind: "text", label: "Title", zod: z.string().trim().min(1).max(200) },
    description: { kind: "textarea", label: "Description", zod: z.string().max(2_000) },
    buttonLabel: { kind: "text", label: "Button label", zod: z.string().trim().max(80) },
    buttonUrl: { kind: "text", label: "Button URL", zod: z.string().trim().max(2_000) },
    backgroundColor: { kind: "color", label: "Background color", zod: colorValue },
    textColor: { kind: "color", label: "Text color", zod: colorValue },
  },
  defaultProps: {
    eyebrow: "YOUR STORE",
    title: "Build a storefront your customers remember",
    description: "Present your products, services, and story in one polished place.",
    buttonLabel: "Shop now",
    buttonUrl: "#products",
    backgroundColor: "#e5e7eb",
    textColor: "#111827",
  },
  Component: (props) => (
    <section
      className="px-6 py-24 md:px-12"
      style={{ backgroundColor: props.backgroundColor, color: props.textColor }}
    >
      <div className="mx-auto max-w-5xl">
        <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] opacity-70">
          {props.eyebrow}
        </p>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight md:text-6xl">
          {props.title}
        </h1>
        <p className="mt-6 max-w-2xl text-lg opacity-80">{props.description}</p>
        <a className={`${buttonClassName} mt-8`} href={props.buttonUrl}>
          {props.buttonLabel}
        </a>
      </div>
    </section>
  ),
});
