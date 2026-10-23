"use client";

import type { ReactNode } from "react";
import ScrollReveal, { RevealWords } from "@/shared/_components/scroll-reveal";

/** Content stays visible until an observed entrance animation actually starts. */
export function ContactReveal({ children, className, delay = 0, heading = false }: { children: ReactNode; className?: string; delay?: number; heading?: boolean }) {
    return (
        <ScrollReveal className={className} delay={delay} mode={heading ? "words" : "section"} data-contact-reveal={heading ? "heading" : "section"}>
            {children}
        </ScrollReveal>
    );
}

export function ContactHeading({ first, second }: { first: string; second: string }) {
    const lines = [first, second].map((line) => line.split(/\s+/));
    const totalWords = lines.reduce((total, words) => total + words.length, 0);
    return (
        <ContactReveal heading>
            <h1 aria-label={`${first} ${second}`} className="text-[clamp(2.25rem,4.8vw,4.5rem)] font-bold leading-[1.08] tracking-[-0.045em] rtl:leading-[1.35] rtl:tracking-normal">
                {lines.map((words, lineIndex) => {
                    const offset = lineIndex === 0 ? 0 : lines[0].length;
                    return <span key={lineIndex} aria-hidden="true" className={`block ${lineIndex === 1 ? "text-muted-foreground" : ""}`}>
                        <RevealWords text={words.join(" ")} offset={offset} total={totalWords} />
                    </span>;
                })}
            </h1>
        </ContactReveal>
    );
}
