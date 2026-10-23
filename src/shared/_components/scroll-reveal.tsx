"use client";

import { useCallback, useEffect, useRef, type CSSProperties, type HTMLAttributes } from "react";
import styles from "./scroll-reveal.module.css";

interface ScrollRevealProps extends HTMLAttributes<HTMLDivElement> {
    delay?: number;
    mode?: "section" | "words";
}

/** Entrances enhance visible content; JavaScript and observers never gate access to it. */
export default function ScrollReveal({ children, className, delay = 0, mode = "section", style, onFocusCapture, onAnimationEnd, ...props }: ScrollRevealProps) {
    const ref = useRef<HTMLDivElement>(null);
    const played = useRef(false);
    const finish = useCallback(() => {
        played.current = true;
        if (ref.current) ref.current.dataset.reveal = "done";
    }, []);

    useEffect(() => {
        const element = ref.current;
        if (!element || played.current || typeof IntersectionObserver === "undefined") return;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
        if (reducedMotion.matches) return;

        const observer = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            observer.disconnect();
            if (played.current || reducedMotion.matches || element.contains(document.activeElement)) return;
            played.current = true;
            element.dataset.reveal = "running";
        }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" });
        observer.observe(element);
        const onPreferenceChange = () => {
            if (reducedMotion.matches) {
                observer.disconnect();
                finish();
            }
        };
        reducedMotion.addEventListener("change", onPreferenceChange);
        return () => {
            observer.disconnect();
            reducedMotion.removeEventListener("change", onPreferenceChange);
        };
    }, [finish]);

    return (
        <div {...props} ref={ref} className={`${styles.reveal} ${className ?? ""}`} data-reveal-mode={mode} style={{ ...style, "--reveal-delay": `${delay}s` } as CSSProperties}
            onFocusCapture={(event) => { finish(); onFocusCapture?.(event); }}
            onAnimationEnd={(event) => {
                if (event.target === event.currentTarget || (mode === "words" && event.target instanceof HTMLElement && event.target.hasAttribute("data-reveal-last"))) finish();
                onAnimationEnd?.(event);
            }}>
            {children}
        </div>
    );
}

/** Whole words preserve Arabic letter joining, with a short, bounded stagger. */
export function RevealWords({ text, offset = 0, total }: { text: string; offset?: number; total?: number }) {
    const words = text.split(/\s+/);
    const count = total ?? offset + words.length;
    return words.map((word, index) => (
        <span key={index}>
            <span data-scroll-reveal-word data-reveal-last={offset + index === count - 1 ? "" : undefined} className="inline-block" style={{ "--reveal-word-delay": `${((offset + index) / Math.max(1, count - 1)) * 0.14}s` } as CSSProperties}>{word}</span>
            {index < words.length - 1 && " "}
        </span>
    ));
}
