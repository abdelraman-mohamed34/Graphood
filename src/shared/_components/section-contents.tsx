"use client";

import { useEffect, useId, useState } from "react";
import styles from "./section-contents.module.css";

interface SectionContentsProps {
    title: string;
    items: readonly { id: string; title: string }[];
}

export default function SectionContents({ title, items }: SectionContentsProps) {
    const titleId = useId();
    const [activeId, setActiveId] = useState(items[0]?.id);

    useEffect(() => {
        const sections = items.flatMap(({ id }) => {
            const element = document.getElementById(id);
            return element ? [element] : [];
        });
        let frame: number | undefined;
        const update = () => {
            frame = undefined;
            // Follow the section at the reading line, even when scrolling skips entire sections.
            const readingLine = Math.min(160, window.innerHeight * 0.3);
            let current = sections[0]?.id;
            for (const section of sections) {
                if (section.getBoundingClientRect().top > readingLine) break;
                current = section.id;
            }
            setActiveId(current);
        };
        const scheduleUpdate = () => {
            if (frame === undefined) frame = window.requestAnimationFrame(update);
        };

        // Opening answers can move sections without scrolling or resizing the window.
        const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleUpdate) : undefined;
        sections.forEach((section) => observer?.observe(section));
        scheduleUpdate();
        window.addEventListener("scroll", scheduleUpdate, { passive: true });
        window.addEventListener("resize", scheduleUpdate);
        window.addEventListener("hashchange", scheduleUpdate);
        window.addEventListener("pageshow", scheduleUpdate);
        return () => {
            observer?.disconnect();
            if (frame !== undefined) window.cancelAnimationFrame(frame);
            window.removeEventListener("scroll", scheduleUpdate);
            window.removeEventListener("resize", scheduleUpdate);
            window.removeEventListener("hashchange", scheduleUpdate);
            window.removeEventListener("pageshow", scheduleUpdate);
        };
    }, [items]);

    return (
        <nav aria-labelledby={titleId}>
            <p id={titleId} className="mb-4 text-xs uppercase tracking-[0.12em] text-muted-foreground rtl:tracking-normal">{title}</p>
            <ol className="border-t border-border">
                {items.map(({ id, title: itemTitle }) => (
                    <li key={id} className="border-b border-border">
                        <a href={`#${id}`} aria-current={activeId === id ? "location" : undefined} className={`${styles.link} flex min-h-12 items-center gap-3 px-3 py-3 text-sm text-neutral-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-light motion-reduce:transition-none`}>
                            <span className="min-w-0 flex-1">{itemTitle}</span>
                        </a>
                    </li>
                ))}
            </ol>
        </nav>
    );
}
