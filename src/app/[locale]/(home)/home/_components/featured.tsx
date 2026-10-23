"use client";

import React, { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type Variants } from "framer-motion";
import { useTranslations } from "next-intl";

const headingWordVariants: Variants = {
    hidden: { opacity: 0, y: "0.4em", filter: "blur(3px)" },
    visible: (delay: number) => ({
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        transition: { delay, duration: 0.42, ease: [0.22, 1, 0.36, 1] },
    }),
};

const systemsData = [
    { id: 2, contentKey: "launch", image: "https://framerusercontent.com/images/sE2Use1gS6Iu2TjVLMfgReOuXJg.png?scale-down-to=1024&width=1500&height=1875 819w,https://framerusercontent.com/images/sE2Use1gS6Iu2TjVLMfgReOuXJg.png?width=1500&height=1875 1500w" },
    { id: 1, contentKey: "build", image: "https://framerusercontent.com/images/KwPgHYJx2ksV19fkdZEd4rhx0K4.png?scale-down-to=1024&width=904&height=1200 771w,https://framerusercontent.com/images/KwPgHYJx2ksV19fkdZEd4rhx0K4.png?width=904&height=1200 904w" },
    { id: 3, contentKey: "scale", image: "https://framerusercontent.com/images/Bv2CVtxrPdILOo9aWrkzNekaXg.jpg?scale-down-to=1024&width=904&height=1200 771w,https://framerusercontent.com/images/Bv2CVtxrPdILOo9aWrkzNekaXg.jpg?width=904&height=1200 904w" },
    { id: 4, contentKey: "unlock", image: "https://framerusercontent.com/images/Ji7XFp3W1nyvXA8VVzaUO6ayo.png?scale-down-to=1024&width=904&height=1200 771w,https://framerusercontent.com/images/Ji7XFp3W1nyvXA8VVzaUO6ayo.png?width=904&height=1200 904w" },
];

function FeaturedCard({ system, title, tag }: { system: (typeof systemsData)[number]; title: string; tag: string }) {
    const cardRef = useRef<HTMLDivElement>(null);

    const { scrollYProgress } = useScroll({
        target: cardRef,
        offset: ["start end", "end start"],
    });

    const cardY = useTransform(scrollYProgress, [0, 1], ["50%", "-50%"]);
    const imageY = useTransform(scrollYProgress, [0, 1], ["-10%", "10%"]);

    return (
        <div ref={cardRef} className="relative h-screen w-full overflow-hidden flex justify-center">
            <motion.div className="absolute inset-0 w-full h-full overflow-hidden">
                <motion.div style={{ y: imageY }} className="absolute inset-[-20%] w-[140%] h-[140%]">
                    <img
                        src={system.image}
                        alt={title}
                        className="w-full h-full object-cover brightness-75"
                    />
                </motion.div>
            </motion.div>

            <div className="absolute inset-0 bg-black/10 z-10" />

            <motion.div style={{ y: cardY }} className="relative translate-y-70 z-20 text-center">
                <h2 className='text-white text-5xl md:text-7xl font-bold tracking-tight'>
                    {title}
                </h2>
                <span className="text-sm uppercase tracking-widest mt-10 text-white block">
                    {tag}
                </span>
            </motion.div>
        </div>
    );
}

export default function Featured() {
    const t = useTranslations("home.landing.featured");
    const reducedMotion = useReducedMotion();
    const title = t("title");
    const words = title.split(" ");

    return (
        <section className='lg:pt-24 pt-16 space-y-16 mt-15'>
            <div className='text-7xl px-5 tracking-tight text-white flex justify-between items-center'>
                <motion.h1
                    className="font-bold"
                    aria-label={title}
                    initial={reducedMotion ? false : "hidden"}
                    whileInView="visible"
                    viewport={{ once: true, amount: 0.6 }}
                >
                    {words.map((word, index) => (
                        <span key={index} aria-hidden="true">
                            <motion.span
                                className="inline-block whitespace-nowrap"
                                variants={headingWordVariants}
                                custom={reducedMotion ? 0 : (index / Math.max(1, words.length - 1)) * 0.12}
                            >
                                {word}
                            </motion.span>
                            {index < words.length - 1 && " "}
                        </span>
                    ))}
                </motion.h1>
            </div>

            <div className="flex flex-col">
                {systemsData.map((system) => (
                    <FeaturedCard
                        key={system.id}
                        system={system}
                        title={t(`systems.${system.contentKey}.title`)}
                        tag={t(`systems.${system.contentKey}.tag`)}
                    />
                ))}
            </div>
        </section>
    );
}
