"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { useTranslations } from "next-intl";
import styles from "./sponsors.module.css";

const wordVariants: Variants = {
    hidden: { opacity: 0, y: "0.4em", filter: "blur(3px)" },
    visible: (delay: number) => ({
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        transition: { delay, duration: 0.42, ease: [0.22, 1, 0.36, 1] },
    }),
};

export default function SponsorsHeading() {
    const t = useTranslations("home.landing.sponsors");
    const reducedMotion = useReducedMotion();
    const lines = [t("titleLine1"), t("titleLine2")];
    const wordsByLine = lines.map((line) => line.split(" "));
    const totalWords = wordsByLine.reduce((total, words) => total + words.length, 0);

    return (
        <motion.h1
            className={`sm:text-5xl ${styles.heading}`}
            aria-label={lines.join(" ")}
            initial={reducedMotion ? false : "hidden"}
            whileInView="visible"
            viewport={{ once: true, amount: 0.6 }}
        >
            {wordsByLine.map((words, lineIndex) => {
                const wordOffset = wordsByLine.slice(0, lineIndex).reduce((total, line) => total + line.length, 0);

                return (
                    <span key={lineIndex} className={styles.headingLine} aria-hidden="true">
                        {words.map((word, wordIndex) => {
                            const delay = ((wordOffset + wordIndex) / Math.max(1, totalWords - 1)) * 0.12;

                            return (
                                <span key={wordIndex}>
                                    <motion.span
                                        className={styles.headingWord}
                                        variants={wordVariants}
                                        custom={reducedMotion ? 0 : delay}
                                    >
                                        {word}
                                    </motion.span>
                                    {wordIndex < words.length - 1 && " "}
                                </span>
                            );
                        })}
                    </span>
                );
            })}
        </motion.h1>
    );
}
