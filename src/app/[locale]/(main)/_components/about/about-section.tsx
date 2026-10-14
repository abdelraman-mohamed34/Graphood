"use client";

import Section from "@/shared/_components/section";
import { motion, type Variants } from "framer-motion";
import { useTranslations } from "next-intl";
import AboutCta from "./about-cta";

export default function AboutSection() {
    const t = useTranslations("home.landing.aboutSection");
    const containerVariants: Variants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.03,
                delayChildren: 0.1,
            },
        },
    };

    const lineVariants: Variants = {
        hidden: { opacity: 0, y: 20 },
        visible: {
            opacity: 1,
            y: 0,
            transition: {
                duration: 0.5,
                ease: [0.25, 1, 0.5, 1],
            },
        },
    };

    return (
        <Section title="About" className="border-b border-gray-500">
            <motion.div
                variants={containerVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-100px" }}
                className="flex flex-col gap-8 items-start"
            >
                <div className="text-2xl text-white leading-relaxed flex flex-col gap-2">
                    <motion.p variants={lineVariants}>
                        Graphood Tech is an emerging automotive technology company
                    </motion.p>
                    <motion.p variants={lineVariants}>
                        building intelligent driving systems for next-generation electric vehicles.
                    </motion.p>
                    <motion.p variants={lineVariants}>
                        Positioned at the intersection of AI, mobility, and performance engineering,
                    </motion.p>
                    <motion.p variants={lineVariants}>
                        the company needed a brand that reflected innovation without losing technical credibility.
                    </motion.p>
                </div>

                <motion.div variants={lineVariants} className="flex flex-wrap gap-4 pt-2">
                    <AboutCta href="/about">{t("learnMore")}</AboutCta>
                    <AboutCta href="/contact" outline>{t("contactUs")}</AboutCta>
                </motion.div>
            </motion.div>
        </Section>
    );
}
