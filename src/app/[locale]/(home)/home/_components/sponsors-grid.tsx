"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import styles from "./sponsors.module.css";

interface Sponsor {
    name: string;
    className: string;
}

const cardVariants: Variants = {
    hidden: { opacity: 0, y: -28 },
    visible: (delay: number) => ({
        opacity: 1,
        y: 0,
        transition: { delay, duration: 0.7, ease: [0.22, 1, 0.36, 1] },
    }),
};

export default function SponsorsGrid({ sponsors }: { sponsors: readonly Sponsor[] }) {
    const reducedMotion = useReducedMotion();

    return (
        <motion.ul
            className={`gap-3 ${styles.grid}`}
            initial={reducedMotion ? false : "hidden"}
            whileInView="visible"
            viewport={{ once: true, amount: 0.15 }}
        >
            {sponsors.map((sponsor, index) => (
                <motion.li
                    key={`${sponsor.name}-${index}`}
                    className={styles.card}
                    variants={cardVariants}
                    custom={reducedMotion ? 0 : 0.12 + index * 0.075}
                >
                    <span dir="ltr" className={`${styles.wordmark} ${sponsor.className}`}>
                        {sponsor.name}
                    </span>
                </motion.li>
            ))}
        </motion.ul>
    );
}
