import { z } from "zod";
import { defineBlock } from "../block-registry";

const buttonClassName =
  "inline-flex items-center justify-center rounded-md bg-black px-5 py-3 text-sm font-semibold text-white transition hover:opacity-80";

const colorValue = z
  .string()
  .trim()
  .regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i, "Must be a hex color like #111827");

export const callToActionBlock = defineBlock({
  type: "CallToAction",
  label: "Call to action",
  fields: {
    title: { kind: "text", label: "Title", zod: z.string().trim().min(1).max(200) },
    description: { kind: "textarea", label: "Description", zod: z.string().max(2_000) },
    buttonLabel: { kind: "text", label: "Button label", zod: z.string().trim().max(80) },
    buttonUrl: { kind: "text", label: "Button URL", zod: z.string().trim().max(2_000) },
    backgroundColor: { kind: "color", label: "Background color", zod: colorValue },
  },
  defaultProps: {
    title: "Ready to get started?",
    description: "Give customers a clear next step.",
    buttonLabel: "Contact us",
    buttonUrl: "#contact",
    backgroundColor: "#f3f4f6",
  },
  Component: (props) => (
    <section className="px-6 py-16 md:px-12" style={{ backgroundColor: props.backgroundColor }}>
      <div className="mx-auto max-w-5xl">
        <h2 className="text-3xl font-bold tracking-tight">{props.title}</h2>
        <p className="mt-3 text-gray-600">{props.description}</p>
        <a className={`${buttonClassName} mt-6`} href={props.buttonUrl}>
          {props.buttonLabel}
        </a>
      </div>
    </section>
  ),
});
