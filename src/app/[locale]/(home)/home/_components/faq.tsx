"use client";

import { useRef, useState } from "react";
import { useInView } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import Section from "@/shared/_components/section";

const faqItems = ["platform", "outwin", "subdomains", "developers", "trial"] as const;
const revealDelays = ["delay-100", "delay-[180ms]", "delay-[260ms]", "delay-[340ms]", "delay-[420ms]"];

function FAQ() {
    const t = useTranslations("home.landing.faq");
    const [openIndex, setOpenIndex] = useState<number | null>(0);
    const sectionRef = useRef<HTMLDivElement>(null);
    const isInView = useInView(sectionRef, { once: true, amount: 0.15 });

    const toggleFAQ = (index: number) => {
        setOpenIndex((currentIndex) => currentIndex === index ? null : index);
    };

    return (
        <div
            ref={sectionRef}
            className={`transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none ${isInView ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0"}`}
        >
            <Section title={t("title")} className="relative flex w-full justify-center overflow-hidden px-5 py-16 text-[#21181b]">
                <div className="relative z-10 flex w-full flex-col items-center">

                    <div className="flex w-full flex-col gap-4">
                        {faqItems.map((item, index) => {
                            const isOpen = openIndex === index;

                            return (
                                <div
                                    key={item}
                                    className={`w-ful mb-5 overflow-hidden border-b border-gray-500 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none ${revealDelays[index]} ${isInView ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0"}`}
                                >
                                    <button
                                        type="button"
                                        id={`faq-question-${item}`}
                                        onClick={() => toggleFAQ(index)}
                                        aria-expanded={isOpen}
                                        aria-controls={`faq-answer-${item}`}
                                        className="group flex w-full cursor-pointer select-none items-center justify-between pb-5 text-start focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary-light"
                                    >
                                        <span className="text-base text-white sm:text-2xl">
                                            {t(`items.${item}.question`)}
                                        </span>
                                        <div
                                            className={`ms-4 shrink-0 transition-[transform,color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${isOpen ? "rotate-180 text-primary-light" : "rotate-0 text-white"}`}
                                        >
                                            <ChevronDown className="size-4" aria-hidden="true" />
                                        </div>
                                    </button>

                                    <div
                                        id={`faq-answer-${item}`}
                                        role="region"
                                        aria-labelledby={`faq-question-${item}`}
                                        aria-hidden={!isOpen}
                                        inert={!isOpen}
                                        className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                                    >
                                        <div className="min-h-0 overflow-hidden">
                                            <div className={`pb-6 pt-1 sm:text-lg text-sm leading-relaxed text-neutral-300 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0 motion-reduce:transition-none ${isOpen ? "translate-y-0" : "-translate-y-2"}`}>
                                                {t(`items.${item}.answer`)}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </Section>
        </div>
    );
}

export default FAQ;
