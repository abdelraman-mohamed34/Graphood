"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Section from "@/shared/_components/section";

const ROTATION_INTERVAL = 5_000;

// Fictional testimonials; stock portraits are illustrative, not customer photos.
const testimonials = [
    {
        id: "novatech",
        portrait: "/images/testimony/tania.jpg",
        en: {
            name: "Tania Oland",
            role: "Founder, NovaTech",
            quote: "Working with Graphood was a turning point for our team. They didn’t just simplify our workflow — they changed how we bring our ideas to life. Every tool feels intentional, intuitive, and deeply aligned with the way we work. We now spend less time managing software and more time building something meaningful. The result is a business that moves faster and a team that feels more connected than ever.",
        },
        ar: {
            name: "تانيا أولاند",
            role: "مؤسسة نوفاتك",
            quote: "كان العمل مع Graphood نقطة تحول لفريقنا. لم يقتصر الأمر على تبسيط خطوات العمل، بل تغيرت الطريقة التي نحول بها أفكارنا إلى واقع. كل أداة مصممة بعناية، سهلة الاستخدام، ومتوافقة مع أسلوب عملنا. أصبحنا نقضي وقتًا أقل في إدارة البرامج ووقتًا أطول في بناء ما يهمنا. والنتيجة هي أعمال تتقدم بسرعة أكبر وفريق أكثر ترابطًا من أي وقت مضى.",
        },
    },
    {
        id: "north-studio",
        portrait: "/images/testimony/adam.jpg",
        en: {
            name: "Adam Karim",
            role: "Creative Director, North Studio",
            quote: "Graphood brought everything we needed into one thoughtful workspace. From our first project to our busiest month, the experience has stayed effortless. Our team can focus on the creative work, our clients always know what comes next, and nothing gets lost along the way. It feels like the platform was built around our studio, giving us the clarity and confidence to take on bigger ideas.",
        },
        ar: {
            name: "آدم كريم",
            role: "المدير الإبداعي، نورث ستوديو",
            quote: "جمعت graphood كل ما نحتاجه في مساحة عمل واحدة مصممة بعناية. من مشروعنا الأول إلى أكثر شهورنا ازدحامًا، ظلت التجربة بسيطة ومريحة. يستطيع فريقنا التركيز على العمل الإبداعي، ويعرف عملاؤنا دائمًا الخطوة التالية، ولا تضيع أي تفاصيل في الطريق. نشعر أن المنصة صممت خصيصًا لاستوديو العمل لدينا، ومنحتنا الوضوح والثقة لتنفيذ أفكار أكبر.",
        },
    },
    {
        id: "orbit-commerce",
        portrait: "/images/testimony/lina.jpg",
        en: {
            name: "Lina Morgan",
            role: "Co-founder, Orbit Commerce",
            quote: "We were looking for a better way to connect our systems without adding more complexity. Graphood gave us exactly that. Launching new services is now straightforward, our developers have the flexibility they need, and our operations stay in sync. What stood out most was the attention to the little details. It’s a foundation we can trust as our business grows and our ambitions get bigger.",
        },
        ar: {
            name: "لينا مورغان",
            role: "شريكة مؤسسة، أوربت كومرس",
            quote: "كنا نبحث عن طريقة أفضل لربط أنظمتنا دون إضافة المزيد من التعقيد، وهذا بالضبط ما قدمته graphood. أصبح إطلاق خدمات جديدة أمرًا بسيطًا، وحصل مطورونا على المرونة التي يحتاجونها، وظلت عملياتنا متزامنة. أكثر ما لفت انتباهنا هو الاهتمام بالتفاصيل الصغيرة. إنها قاعدة يمكننا الاعتماد عليها مع نمو أعمالنا واتساع طموحاتنا.",
        },
    },
] as const;

function TestimonyQuote({ quotes, quote, animate }: { quotes: readonly string[]; quote: string; animate: boolean }) {
    const measurementRef = useRef<HTMLParagraphElement>(null);
    const [measurement, setMeasurement] = useState<{ quote: string; lines: string[] }>({ quote: "", lines: [] });
    const reducedMotion = useReducedMotion();

    useEffect(() => {
        const element = measurementRef.current;
        if (!element) return;

        const measureLines = () => {
            const lines: string[] = [];
            let previousTop = -Infinity;

            for (const word of Array.from(element.children)) {
                const top = word.getBoundingClientRect().top;
                if (Math.abs(top - previousTop) > 2) {
                    lines.push(word.textContent ?? "");
                    previousTop = top;
                } else {
                    lines[lines.length - 1] += word.textContent ?? "";
                }
            }

            setMeasurement((current) => current.quote === quote && current.lines.join("\n") === lines.join("\n")
                ? current
                : { quote, lines });
        };

        const observer = new ResizeObserver(measureLines);
        observer.observe(element);
        let active = true;
        void document.fonts.ready.then(() => { if (active) measureLines(); });

        return () => {
            active = false;
            observer.disconnect();
        };
    }, [quote]);

    const lines = measurement.quote === quote ? measurement.lines : [];

    return (
        <div className="relative grid text-lg leading-[1.4] tracking-tight sm:text-2xl lg:text-[clamp(1.75rem,2.2vw,2.5rem)]">
            {quotes.map((text) => (
                <p
                    key={text}
                    ref={text === quote ? measurementRef : undefined}
                    aria-hidden="true"
                    className="pointer-events-none invisible col-start-1 row-start-1"
                >
                    {text.split(" ").map((word, index) => (
                        <span key={index} className="inline-block whitespace-nowrap">{word}{"\u00a0"}</span>
                    ))}
                </p>
            ))}
            <blockquote className="col-start-1 row-start-1 min-w-0">
                <p className="sr-only">{quote}</p>
                <div key={quote} aria-hidden="true">
                    {lines.map((line, index) => (
                        <div key={index} className="overflow-hidden">
                            <motion.p
                                initial={reducedMotion ? false : { opacity: 0, y: "-100%" }}
                                animate={animate || reducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: "-100%" }}
                                transition={{ duration: reducedMotion ? 0 : 0.6, delay: reducedMotion ? 0 : index * 0.1, ease: [0.22, 1, 0.36, 1] }}
                                className="motion-reduce:translate-y-0 motion-reduce:opacity-100"
                            >
                                {line.trim()}
                            </motion.p>
                        </div>
                    ))}
                </div>
            </blockquote>
        </div>
    );
}

export default function Testimony() {
    const t = useTranslations("home.landing.testimony");
    const locale = useLocale() === "ar" ? "ar" : "en";
    const sectionRef = useRef<HTMLDivElement>(null);
    const isInView = useInView(sectionRef, { once: true, amount: 0.2 });
    const [activeIndex, setActiveIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(true);
    const testimonial = testimonials[activeIndex];
    const content = testimonial[locale];

    useEffect(() => {
        if (!isInView || !isPlaying) return;
        const timer = window.setInterval(() => {
            setActiveIndex((index) => (index + 1) % testimonials.length);
        }, ROTATION_INTERVAL);
        return () => window.clearInterval(timer);
    }, [isInView, isPlaying]);

    return (
        <div ref={sectionRef}>
            <Section
                id="testimony"
                title={t("title")}
                className="bg-[#141414] text-white"
                containerClassName="items-start lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] [&>div]:min-w-0 [&>div]:w-full [&>h2]:text-3xl sm:[&>h2]:text-4xl lg:[&>h2]:text-5xl"
            >
                <div className="w-full max-w-[1150px]">
                    <TestimonyQuote quotes={testimonials.map((item) => item[locale].quote)} quote={content.quote} animate={isInView} />
                    <div className="mt-10 flex items-end justify-between gap-4 sm:mt-12">
                        <div className="flex min-w-0 items-center gap-4 sm:gap-6">
                            <div
                                aria-hidden="true"
                                className="relative size-14 shrink-0 overflow-hidden bg-neutral-800 sm:size-[70px]"
                            >
                                {testimonials.map((item) => (
                                    <Image
                                        key={item.id}
                                        src={item.portrait}
                                        alt=""
                                        width={70}
                                        height={70}
                                        loading="eager"
                                        unoptimized
                                        className={`absolute inset-0 size-full object-cover ${item.id === testimonial.id ? "visible" : "invisible"}`}
                                    />
                                ))}
                            </div>
                            <div className="min-w-0 space-y-2">
                                <p className="text-lg leading-tight tracking-tight sm:text-2xl">{content.name}</p>
                                <p className="text-sm leading-relaxed text-neutral-300 sm:text-lg">{content.role}</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsPlaying((current) => !current)}
                            aria-label={isPlaying ? t("pause") : t("play")}
                            className="flex size-10 shrink-0 items-center justify-center text-neutral-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none"
                        >
                            {isPlaying ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
                        </button>
                    </div>
                </div>
            </Section>
        </div>
    );
}
