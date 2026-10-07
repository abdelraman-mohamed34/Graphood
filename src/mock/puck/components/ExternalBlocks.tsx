import type { ComponentConfig } from "@puckeditor/core";

export type HeroProps = {
    title: string;
    description: string;
    buttonLabel: string;
    buttonUrl: string;
    backgroundColor: string;
    textColor: string;
};

export type TextSectionProps = {
    title: string;
    body: string;
    alignment: "left" | "center" | "right";
};

export type FeatureGridProps = {
    title: string;
    items: Array<{ title: string; description: string }>;
};

export const Hero: ComponentConfig<HeroProps> = {
    fields: {
        title: { type: "text" },
        description: { type: "textarea" },
        buttonLabel: { type: "text" },
        buttonUrl: { type: "text" },
        backgroundColor: { type: "text" },
        textColor: { type: "text" },
    },
    defaultProps: {
        title: "مرحباً بك",
        description: "اكتشف منتجاتنا المميزة",
        buttonLabel: "ابدأ الآن",
        buttonUrl: "#",
        backgroundColor: "#0F172A",
        textColor: "#F8FAFC",
    },
    render: ({ title, description, buttonLabel, buttonUrl, backgroundColor, textColor }) => (
        <section style={{ backgroundColor, color: textColor }} className="w-full py-20 px-6 text-center min-h-[400px] flex items-center justify-center">
            <div className="max-w-4xl mx-auto space-y-6">
                <h1 className="text-5xl font-extrabold tracking-tight">{title}</h1>
                <p className="text-xl opacity-90 max-w-2xl mx-auto">{description}</p>
                {buttonLabel ? <a href={buttonUrl || "#"} className="inline-block px-8 py-4 bg-indigo-600 text-white font-semibold rounded-xl">{buttonLabel}</a> : null}
            </div>
        </section>
    ),
};

export const TextSection: ComponentConfig<TextSectionProps> = {
    fields: {
        title: { type: "text" },
        body: { type: "textarea" },
        alignment: {
            type: "select",
            options: [
                { label: "يسار", value: "left" },
                { label: "وسط", value: "center" },
                { label: "يمين", value: "right" },
            ],
        },
    },
    defaultProps: { title: "عنوان القسم", body: "نص القسم", alignment: "center" },
    render: ({ title, body, alignment }) => (
        <section className="w-full py-16 px-6">
            <div className="max-w-4xl mx-auto space-y-4" style={{ textAlign: alignment }}>
                <h2 className="text-3xl font-bold text-slate-900">{title}</h2>
                <p className="text-lg text-slate-600 whitespace-pre-wrap">{body}</p>
            </div>
        </section>
    ),
};

export const FeatureGrid: ComponentConfig<FeatureGridProps> = {
    fields: {
        title: { type: "text" },
        items: {
            type: "array",
            arrayFields: {
                title: { type: "text" },
                description: { type: "textarea" },
            },
        },
    },
    defaultProps: { title: "مميزاتنا", items: [] },
    render: ({ title, items }) => (
        <section className="w-full py-16 px-6 bg-slate-50">
            <div className="max-w-6xl mx-auto">
                <h2 className="text-3xl font-bold text-slate-900 text-center mb-12">{title}</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {items.map((item, index) => (
                        <article key={`${item.title}-${index}`} className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
                            <h3 className="text-xl font-bold text-slate-900 mb-3">{item.title}</h3>
                            <p className="text-slate-600">{item.description}</p>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    ),
};
