import type { Config, PuckContext } from "@puckeditor/core";
import type { TenantSiteDocument } from "./types";

type HeroProps = {
  eyebrow: string;
  title: string;
  description: string;
  buttonLabel: string;
  buttonUrl: string;
  backgroundColor: string;
  textColor: string;
};

type TextSectionProps = {
  title: string;
  body: string;
  align: "left" | "center" | "right";
};

type FeatureGridProps = {
  title: string;
  items: Array<{ title: string; description: string }>;
};

type CallToActionProps = {
  title: string;
  description: string;
  buttonLabel: string;
  buttonUrl: string;
  backgroundColor: string;
};

type PuckComponentProps<Props> = Props & {
  id: string;
  puck: PuckContext;
  editMode?: boolean;
};

type TenantSiteComponents = {
  Hero: HeroProps;
  TextSection: TextSectionProps;
  FeatureGrid: FeatureGridProps;
  CallToAction: CallToActionProps;
};

const buttonClassName =
  "inline-flex items-center justify-center rounded-md bg-black px-5 py-3 text-sm font-semibold text-white transition hover:opacity-80";

export const tenantSiteConfig = {
  components: {
    Hero: {
      label: "Hero",
      fields: {
        eyebrow: { type: "text", label: "Eyebrow" },
        title: { type: "text", label: "Title" },
        description: { type: "textarea", label: "Description" },
        buttonLabel: { type: "text", label: "Button label" },
        buttonUrl: { type: "text", label: "Button URL" },
        backgroundColor: { type: "text", label: "Background color" },
        textColor: { type: "text", label: "Text color" },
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
      render: (props: PuckComponentProps<HeroProps>) => (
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
    },
    TextSection: {
      label: "Text section",
      fields: {
        title: { type: "text", label: "Title" },
        body: { type: "textarea", label: "Body" },
        align: {
          type: "select",
          label: "Alignment",
          options: [
            { label: "Left", value: "left" },
            { label: "Center", value: "center" },
            { label: "Right", value: "right" },
          ],
        },
      },
      defaultProps: {
        title: "Tell your story",
        body: "Add a short introduction to your business and what makes it different.",
        align: "left",
      },
      render: (props: PuckComponentProps<TextSectionProps>) => (
        <section className={`px-6 py-16 text-${props.align} md:px-12`}>
          <div className="mx-auto max-w-3xl">
            <h2 className="text-3xl font-bold tracking-tight">{props.title}</h2>
            <p className="mt-4 whitespace-pre-line text-base leading-7 text-gray-600">
              {props.body}
            </p>
          </div>
        </section>
      ),
    },
    FeatureGrid: {
      label: "Feature grid",
      fields: {
        title: { type: "text", label: "Title" },
        items: {
          type: "array",
          label: "Items",
          arrayFields: {
            title: { type: "text", label: "Title" },
            description: { type: "textarea", label: "Description" },
          },
          defaultItemProps: { title: "New item", description: "Describe this item." },
          getItemSummary: (item) => item.title,
          min: 1,
          max: 6,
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
      render: (props: PuckComponentProps<FeatureGridProps>) => (
        <section className="px-6 py-16 md:px-12">
          <div className="mx-auto max-w-5xl">
            <h2 className="text-3xl font-bold tracking-tight">{props.title}</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {props.items.map((item) => (
                <article className="rounded-md border border-gray-200 p-6" key={item.title}>
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-gray-600">{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      ),
    },
    CallToAction: {
      label: "Call to action",
      fields: {
        title: { type: "text", label: "Title" },
        description: { type: "textarea", label: "Description" },
        buttonLabel: { type: "text", label: "Button label" },
        buttonUrl: { type: "text", label: "Button URL" },
        backgroundColor: { type: "text", label: "Background color" },
      },
      defaultProps: {
        title: "Ready to get started?",
        description: "Give customers a clear next step.",
        buttonLabel: "Contact us",
        buttonUrl: "#contact",
        backgroundColor: "#f3f4f6",
      },
      render: (props: PuckComponentProps<CallToActionProps>) => (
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
    },
  },
} satisfies Config<TenantSiteComponents>;

export const defaultTenantSiteDocument: TenantSiteDocument = {
  version: 1,
  root: { props: {} },
  content: [
    {
      type: "Hero",
      props: {
        eyebrow: "YOUR STORE",
        title: "Build a storefront your customers remember",
        description: "Present your products, services, and story in one polished place.",
        buttonLabel: "Shop now",
        buttonUrl: "#products",
        backgroundColor: "#e5e7eb",
        textColor: "#111827",
      },
      id: "hero",
    },
    {
      type: "FeatureGrid",
      props: {
        title: "Why customers choose us",
        items: [
          { title: "Quality", description: "Carefully selected products and reliable service." },
          { title: "Simple", description: "A clear buying experience from start to finish." },
          { title: "Local", description: "A business built around the people we serve." },
        ],
      },
      id: "features",
    },
  ],
};
