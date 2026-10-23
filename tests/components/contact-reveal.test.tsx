/** @jest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { ContactHeading, ContactReveal } from "@/app/[locale]/(main)/contact/_components/contact-reveal";

let container: HTMLDivElement;
let root: Root;
let reducedMotion: boolean;
let observerCallback: IntersectionObserverCallback;
let preferenceCallback: () => void;
const observe = jest.fn();
const disconnect = jest.fn();
const originalObserver = globalThis.IntersectionObserver;
const originalMatchMedia = window.matchMedia;

beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    observe.mockClear();
    disconnect.mockClear();
    reducedMotion = false;
    window.matchMedia = jest.fn().mockImplementation(() => ({
        get matches() { return reducedMotion; },
        addEventListener: (_type: string, callback: () => void) => { preferenceCallback = callback; },
        removeEventListener: jest.fn(),
    }));
    globalThis.IntersectionObserver = jest.fn().mockImplementation((callback: IntersectionObserverCallback) => {
        observerCallback = callback;
        return { observe, disconnect };
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    globalThis.IntersectionObserver = originalObserver;
    window.matchMedia = originalMatchMedia;
});

async function enterViewport() {
    await act(async () => observerCallback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
}

test("server-rendered headings stay readable without JavaScript and have a single accessible label", () => {
    const html = renderToStaticMarkup(<ContactHeading first="Your next step." second="Starts with a conversation." />);
    expect(html).toContain('aria-label="Your next step. Starts with a conversation."');
    expect(html).not.toContain('data-reveal="running"');
    expect(html).not.toContain("opacity:0");
    expect(html).not.toContain("inert");
});

test("entrances start when observed and remain finished on later viewport entries", async () => {
    await act(async () => root.render(<ContactReveal><p>Contact us</p></ContactReveal>));
    const reveal = container.firstElementChild!;
    expect(reveal.getAttribute("data-reveal")).toBeNull();
    await enterViewport();
    expect(reveal.getAttribute("data-reveal")).toBe("running");
    expect(disconnect).toHaveBeenCalled();
    await act(async () => reveal.dispatchEvent(new Event("animationend", { bubbles: true })));
    await enterViewport();
    expect(reveal.getAttribute("data-reveal")).toBe("done");
});

test("reduced motion and missing observers leave content visible without an entrance", async () => {
    reducedMotion = true;
    await act(async () => root.render(<ContactReveal key="reduced"><p>Contact us</p></ContactReveal>));
    expect(observe).not.toHaveBeenCalled();
    expect(container.firstElementChild?.getAttribute("data-reveal")).toBeNull();
    reducedMotion = false;
    Object.defineProperty(globalThis, "IntersectionObserver", { configurable: true, writable: true, value: undefined });
    await act(async () => root.render(<ContactReveal key="unsupported"><p>Contact us</p></ContactReveal>));
    expect(container.textContent).toBe("Contact us");
    expect(container.firstElementChild?.getAttribute("data-reveal")).toBeNull();
});

test("keyboard focus cancels an entrance and prevents it from starting again", async () => {
    await act(async () => root.render(<ContactReveal><input aria-label="Name" /></ContactReveal>));
    await act(async () => container.querySelector("input")!.focus());
    await enterViewport();
    expect(container.firstElementChild?.getAttribute("data-reveal")).toBe("done");
    expect(document.activeElement).toBe(container.querySelector("input"));
});

test("switching to reduced motion finishes a running entrance immediately", async () => {
    await act(async () => root.render(<ContactReveal><p>Contact us</p></ContactReveal>));
    await enterViewport();
    reducedMotion = true;
    await act(async () => preferenceCallback());
    expect(container.firstElementChild?.getAttribute("data-reveal")).toBe("done");
});
