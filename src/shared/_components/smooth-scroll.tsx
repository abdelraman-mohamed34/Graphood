"use client";

import { useLightweightMotion } from "@/shared/lib/hooks/use-lightweight-motion";
import { useSpring } from "framer-motion";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

/** Smooth the document's wheel scrolling without transforming fixed/sticky elements. */
export default function SmoothScroll() {
    const disableMotion = useLightweightMotion();
    const pathname = usePathname();
    const position = useSpring(0, {
        stiffness: 200,
        damping: 26,
        mass: 0.5,
        restDelta: 0.5,
        restSpeed: 0.5,
    });

    useEffect(() => {
        if (disableMotion) return;

        let target = window.scrollY;
        let appliedPosition = target;
        let animating = false;
        position.jump(target);

        function syncPosition() {
            animating = false;
            target = window.scrollY;
            appliedPosition = target;
            position.jump(target);
        }

        const unsubscribe = position.on("change", (value) => {
            if (!animating) return;
            window.scrollTo({ top: value, behavior: "instant" });
            appliedPosition = window.scrollY;
        });

        function onScroll() {
            // Keyboard, scrollbar, focus and anchor navigation can interrupt the spring.
            if (Math.abs(window.scrollY - appliedPosition) > 2) syncPosition();
        }

        function onWheel(event: WheelEvent) {
            if (event.defaultPrevented || !event.cancelable || event.ctrlKey || event.shiftKey ||
                Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.deltaY === 0) return;

            const root = document.scrollingElement;
            if (!root || /hidden|clip/.test(getComputedStyle(document.body).overflowY) ||
                /hidden|clip/.test(getComputedStyle(document.documentElement).overflowY)) {
                syncPosition();
                return;
            }

            for (const element of event.composedPath()) {
                if (!(element instanceof HTMLElement) || element === root || element === document.body) continue;
                if (element.matches("select, input[type='range'], [data-smooth-scroll='off']")) {
                    syncPosition();
                    return;
                }

                const style = getComputedStyle(element);
                if (!/auto|scroll/.test(style.overflowY) || element.scrollHeight <= element.clientHeight) continue;
                const canScroll = event.deltaY < 0
                    ? element.scrollTop > 0
                    : element.scrollTop + element.clientHeight < element.scrollHeight - 1;
                if (canScroll || /contain|none/.test(style.overscrollBehaviorY)) {
                    syncPosition();
                    return;
                }
            }

            const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1);
            const maximum = Math.max(0, root.scrollHeight - root.clientHeight);
            target = Math.max(0, Math.min(maximum, target + delta));
            event.preventDefault();
            animating = true;
            position.set(target);
        }

        function onKeyDown(event: KeyboardEvent) {
            if (SCROLL_KEYS.has(event.key)) syncPosition();
        }

        window.addEventListener("wheel", onWheel, { passive: false });
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("pointerdown", syncPosition, { passive: true });
        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("resize", syncPosition);

        return () => {
            animating = false;
            unsubscribe();
            position.stop();
            window.removeEventListener("wheel", onWheel);
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("pointerdown", syncPosition);
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("resize", syncPosition);
        };
    }, [disableMotion, pathname, position]);

    return null;
}
