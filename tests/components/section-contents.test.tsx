/** @jest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import SectionContents from "@/shared/_components/section-contents";

const items = [
    { id: "purchase", title: "Purchase" },
    { id: "subscription", title: "Subscription" },
    { id: "refund", title: "Refund" },
];
let container: HTMLDivElement;
let sections: HTMLElement[];
let positions: number[];
let root: Root;
let frames: Map<number, FrameRequestCallback>;
let nextFrame: number;

beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    positions = [300, 700, 1100];
    frames = new Map();
    nextFrame = 0;
    jest.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
        frames.set(++nextFrame, callback);
        return nextFrame;
    });
    jest.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => { frames.delete(id); });
    sections = items.map(({ id }, index) => {
        const section = document.createElement("section");
        section.id = id;
        section.getBoundingClientRect = () => ({ top: positions[index] } as DOMRect);
        document.body.appendChild(section);
        return section;
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    sections.forEach((section) => section.remove());
    jest.restoreAllMocks();
});

async function flushFrames() {
    await act(async () => {
        const pending = Array.from(frames.values());
        frames.clear();
        pending.forEach((callback) => callback(0));
    });
}

function activeLink() {
    const active = container.querySelectorAll('a[aria-current="location"]');
    expect(active).toHaveLength(1);
    return active[0].getAttribute("href");
}

test("restored scroll positions select the visible section on mount", async () => {
    positions = [-600, -100, 400];
    await act(async () => root.render(<SectionContents title="On this page" items={items} />));
    await flushFrames();
    expect(activeLink()).toBe("#subscription");
    expect(Array.from(container.querySelectorAll("a"), (link) => link.hash)).toEqual(items.map(({ id }) => `#${id}`));
});

test("scrolling down across multiple sections and back up keeps exactly one current link", async () => {
    await act(async () => root.render(<SectionContents title="On this page" items={items} />));
    await flushFrames();
    expect(activeLink()).toBe("#purchase");
    positions = [-1000, -600, 50];
    window.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("scroll"));
    expect(frames.size).toBe(1);
    await flushFrames();
    expect(activeLink()).toBe("#refund");
    positions = [-100, 300, 700];
    window.dispatchEvent(new Event("scroll"));
    await flushFrames();
    expect(activeLink()).toBe("#purchase");
});

test("anchor navigation and resizing re-evaluate the section without needing another scroll", async () => {
    await act(async () => root.render(<SectionContents title="On this page" items={items} />));
    await flushFrames();
    positions = [-600, 32, 500];
    window.dispatchEvent(new Event("hashchange"));
    await flushFrames();
    expect(activeLink()).toBe("#subscription");
    positions = [-1100, -600, 32];
    window.dispatchEvent(new Event("resize"));
    await flushFrames();
    expect(activeLink()).toBe("#refund");
});

test("unmounting cancels pending updates and detaches listeners", async () => {
    await act(async () => root.render(<SectionContents title="On this page" items={items} />));
    expect(frames.size).toBe(1);
    await act(async () => root.render(null));
    expect(frames.size).toBe(0);
    window.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("resize"));
    window.dispatchEvent(new Event("hashchange"));
    expect(frames.size).toBe(0);
});

test("answer height changes update the active section and the observer is cleaned up", async () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
    let notifyResize: ResizeObserverCallback;
    const observe = jest.fn();
    const disconnect = jest.fn();
    Object.defineProperty(globalThis, "ResizeObserver", {
        configurable: true,
        value: jest.fn().mockImplementation((callback: ResizeObserverCallback) => {
            notifyResize = callback;
            return { observe, disconnect };
        }),
    });

    try {
        positions = [-400, 100, 500];
        await act(async () => root.render(<SectionContents title="Topics" items={items} />));
        await flushFrames();
        expect(activeLink()).toBe("#subscription");
        expect(observe.mock.calls.map(([element]) => element)).toEqual(sections);

        // Expanding an earlier answer pushes the next section below the reading line.
        positions = [-400, 350, 750];
        notifyResize!([], {} as ResizeObserver);
        await flushFrames();
        expect(activeLink()).toBe("#purchase");

        await act(async () => root.render(null));
        expect(disconnect).toHaveBeenCalledTimes(1);
    } finally {
        if (descriptor) Object.defineProperty(globalThis, "ResizeObserver", descriptor);
        else Reflect.deleteProperty(globalThis, "ResizeObserver");
    }
});

test("multiple contents lists have distinct accessible titles", async () => {
    await act(async () => root.render(<>
        <SectionContents title="First topics" items={items} />
        <SectionContents title="Other topics" items={items} />
    </>));
    await flushFrames();
    const titles = Array.from(container.querySelectorAll("nav"), (nav) => {
        const titleId = nav.getAttribute("aria-labelledby")!;
        return document.getElementById(titleId);
    });
    expect(titles.map((title) => title?.textContent)).toEqual(["First topics", "Other topics"]);
    expect(titles[0]).not.toBe(titles[1]);
});
