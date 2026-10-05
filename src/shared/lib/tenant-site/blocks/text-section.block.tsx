import { z } from "zod";
import { defineBlock } from "../block-registry";

export const textSectionBlock = defineBlock({
  type: "TextSection",
  label: "Text section",
  fields: {
    title: { kind: "text", label: "Title", zod: z.string().trim().max(200) },
    body: { kind: "textarea", label: "Body", zod: z.string().max(20_000) },
    align: {
      kind: "select",
      label: "Alignment",
      options: [
        { label: "Left", value: "left" },
        { label: "Center", value: "center" },
        { label: "Right", value: "right" },
      ],
      zod: z.enum(["left", "center", "right"]),
    },
  },
  defaultProps: {
    title: "Tell your story",
    body: "Add a short introduction to your business and what makes it different.",
    align: "left",
  },
  Component: (props) => (
    <section className={`px-6 py-16 text-${props.align} md:px-12`}>
      <div className="mx-auto max-w-3xl">
        <h2 className="text-3xl font-bold tracking-tight">{props.title}</h2>
        <p className="mt-4 whitespace-pre-line text-base leading-7 text-gray-600">
          {props.body}
        </p>
      </div>
    </section>
  ),
});
