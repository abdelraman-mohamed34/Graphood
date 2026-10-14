"use client";

import { Link } from "@/i18n/navigation";
import { useLightweightMotion } from "@/shared/lib/hooks/use-lightweight-motion";
import { motion, type Transition } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";

const MotionLink = motion.create(Link);

interface AboutCtaProps {
    href: string;
    children: ReactNode;
    outline?: boolean;
}

export default function AboutCta({ href, children, outline = false }: AboutCtaProps) {
    const reduceMotion = useLightweightMotion();
    const isRtl = useLocale() === "ar";
    const direction = isRtl ? -1 : 1;
    const transition: Transition = {
        duration: reduceMotion ? 0 : 0.5,
        ease: [0.76, 0, 0.24, 1],
    };

    return (
        <MotionLink
            href={href}
            initial="rest"
            animate="rest"
            whileHover="hovered"
            whileFocus="hovered"
            variants={{ rest: { color: "#ffffff" }, hovered: { color: "#141414" } }}
            transition={{ duration: reduceMotion ? 0 : 0.3 }}
            className={`relative isolate inline-flex min-h-[50px] max-w-full items-center overflow-hidden ps-5 pe-14 text-base font-medium leading-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white md:text-[20px] ${outline ? "border border-white bg-[#141414]" : "bg-white"}`}
        >
            <motion.span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 z-0 ${outline ? "bg-white" : "bg-[#ff5a00]"}`}
                style={{ transformOrigin: (outline !== isRtl) ? "left center" : "right center" }}
                variants={{ rest: { scaleX: outline ? 0 : 1 }, hovered: { scaleX: outline ? 1 : 0 } }}
                transition={transition}
            />
            <motion.span
                className="relative z-10"
                variants={{ rest: { x: 0 }, hovered: { x: direction * 28 } }}
                transition={{ ...transition, delay: reduceMotion ? 0 : 0.04 }}
            >
                {children}
            </motion.span>
            <motion.span
                aria-hidden="true"
                className="absolute end-5 z-10 flex size-[18px] items-center justify-center"
                variants={{ rest: { x: 0, opacity: 1 }, hovered: { x: direction * 48, opacity: 0 } }}
                transition={{ ...transition, duration: reduceMotion ? 0 : 0.3 }}
            >
                <ArrowRight className="size-[18px] rtl:rotate-180" strokeWidth={1.8} />
            </motion.span>
            <motion.span
                aria-hidden="true"
                className="absolute start-5 z-10 flex size-[18px] items-center justify-center"
                variants={{ rest: { x: direction * -48, opacity: 0 }, hovered: { x: 0, opacity: 1 } }}
                transition={{ ...transition, delay: reduceMotion ? 0 : 0.12 }}
            >
                <ArrowRight className="size-[18px] rtl:rotate-180" strokeWidth={1.8} />
            </motion.span>
        </MotionLink>
    );
}
