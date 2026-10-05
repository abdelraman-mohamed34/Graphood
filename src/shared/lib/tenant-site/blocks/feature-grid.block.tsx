import { z } from "zod";
import { defineBlock } from "../block-registry";

const featureGridItemFields = {
  title: { kind: "text" as const, label: "Title", zod: z.string().trim().min(1).max(200) },
  description: { kind: "textarea" as const, label: "Description", zod: z.string().max(2_000) },
};

const featureGridItemSchema = z
  .object({
    title: featureGridItemFields.title.zod,
    description: featureGridItemFields.description.zod.optional(),
  })
  .strict();

export const featureGridBlock = defineBlock({
  type: "FeatureGrid",
  label: "Feature grid",
  fields: {
    title: { kind: "text", label: "Title", zod: z.string().trim().max(200) },
    items: {
      kind: "array",
      label: "Items",
      arrayFields: featureGridItemFields,
      min: 1,
      max: 6,
      defaultItemProps: { title: "New item", description: "Describe this item." },
      getItemSummary: (item) => (typeof item.title === "string" ? item.title : "Item"),
      zod: z.array(featureGridItemSchema).min(1).max(6),
    },
  },
  defaultProps: {
    title: "Why customers choose us",
    items: [
      { title: "Quality", description: "Carefully selected products and reliable service." },
      { title: "Simple", description: "A clear buying experience from start to finish." },
      { title: "Local", description: "A business built around the people we serve." },
    ],
  },
  Component: (props) => (
    <section className="px-6 py-16 md:px-12">
      <div className="mx-auto max-w-5xl">
        <h2 className="text-3xl font-bold tracking-tight">{props.title}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {props.items.map((item, index) => (
            <article className="rounded-md border border-gray-200 p-6" key={`${item.title}-${index}`}>
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-gray-600">{item.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  ),
});
