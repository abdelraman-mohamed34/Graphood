/** @jest-environment jsdom */

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import MarketplaceExplorer from "@/app/[locale]/(main)/marketplace/_components/marketplace-explorer";
import type { MarketplaceSystem } from "@/shared/lib/supabase/services/systems/get-marketplace-systems.service";

let mockLocale = "en";
let mockLoading = false;
let mockError: Error | null = null;
let mockTagsError: Error | null = null;
let mockReducedMotion = false;
let mockSaveData = false;
const mockRefetch = jest.fn();
const mockCopy = jest.fn();
const mockScroll = jest.fn();
const mockSuccess = jest.fn();
const mockToastError = jest.fn();
const mockTags = [
    { id: "business", name_en: "Business", name_ar: "أعمال", slug: "business" },
    { id: "developer", name_en: "Developer", name_ar: "مطوّر", slug: "developer" },
];
const mockSystems: MarketplaceSystem[] = [
    { id: "one", name: "Inventory", description: "Stock management", owner_id: "owner", tags: [{ ...mockTags[0], name: "Business" }], image_url: null, icon_url: null },
    { id: "two", name: "Analytics", description: "Stock reporting", owner_id: "owner", tags: [{ ...mockTags[1], name: "Developer" }], image_url: null, icon_url: null },
];

jest.mock("next-intl", () => ({
    useLocale: () => mockLocale,
    useTranslations: () => (key: string, values?: Record<string, unknown>) => values?.name ? `${key} ${values.name}` : key,
}));
jest.mock("@/shared/lib/hooks/systems/use-systems", () => ({ useSystems: () => ({ data: mockSystems, isLoading: mockLoading, error: mockError, refetch: mockRefetch, isFetching: false }) }));
jest.mock("@/shared/lib/hooks/tags/use-tag", () => ({ useTags: () => ({ data: mockTagsError ? [] : mockTags, error: mockTagsError }) }));
jest.mock("@/i18n/navigation", () => ({
    Link: ({ href, children, ...props }: { href: string; children: ReactNode }) => <a href={`/${mockLocale}${href}`} {...props}>{children}</a>,
    getPathname: ({ locale, href }: { locale: string; href: string }) => `/${locale}${href}`,
}));
jest.mock("@/shared/_components/animated-cta", () => ({
    __esModule: true,
    default: ({ children, type }: { children: ReactNode; type: "submit" }) => <button type={type}>{children}</button>,
}));
jest.mock("sonner", () => ({ toast: { success: (...args: unknown[]) => mockSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) } }));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mockLocale = "en";
    mockLoading = false;
    mockError = null;
    mockTagsError = null;
    mockReducedMotion = false;
    mockSaveData = false;
    mockRefetch.mockReset();
    mockCopy.mockReset().mockResolvedValue(undefined);
    mockSuccess.mockReset();
    mockToastError.mockReset();
    mockScroll.mockReset();
    window.matchMedia = jest.fn().mockImplementation(() => ({ matches: mockReducedMotion, addEventListener: jest.fn(), removeEventListener: jest.fn() }));
    Object.defineProperty(navigator, "connection", { configurable: true, get: () => ({ saveData: mockSaveData }) });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: mockCopy } });
    HTMLElement.prototype.scrollIntoView = mockScroll;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

const render = async () => { await act(async () => root.render(<MarketplaceExplorer />)); };
const click = async (text: string) => {
    const button = Array.from(container.querySelectorAll("button")).find((node) => node.textContent === text)!;
    expect(button).toBeDefined();
    await act(async () => button.click());
};
async function search(value: string) {
    await act(async () => {
        const input = container.querySelector("input")!;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
    });
}

test("search and category filters combine, and clearing restores all systems", async () => {
    await render();
    await search(" STOCK ");
    expect(container.querySelectorAll("article")).toHaveLength(2);
    await click("Business");
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(container.querySelector("article")?.textContent).toContain("Inventory");
    await search("no match");
    expect(container.querySelectorAll("article")).toHaveLength(0);
    expect(container.textContent).toContain("empty.title");
    await click("filters.clear");
    expect(container.querySelectorAll("article")).toHaveLength(2);
    expect(container.querySelector("input")?.value).toBe("");
});

test("Arabic categories are displayed and Arabic tag names are searchable", async () => {
    mockLocale = "ar";
    await render();
    expect(container.querySelector('[role="group"]')?.textContent).toContain("مطوّر");
    await search("مطوّر");
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(container.querySelector("article a")?.getAttribute("href")).toBe("/ar/marketplace/systems/two");
});

test("submitting search focuses and scrolls to the results without navigation", async () => {
    mockReducedMotion = true;
    await render();
    const event = new Event("submit", { bubbles: true, cancelable: true });
    await act(async () => { container.querySelector("form")!.dispatchEvent(event); });
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe("marketplace-heading");
    expect(mockScroll).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
});

test("sharing copies the locale-aware detail link and has no enclosing anchor", async () => {
    mockLocale = "ar";
    await render();
    const share = container.querySelector<HTMLButtonElement>('button[aria-label="card.share Inventory"]')!;
    expect(share.closest("a")).toBeNull();
    await act(async () => share.click());
    expect(mockCopy).toHaveBeenCalledWith("http://localhost/ar/marketplace/systems/one");
    expect(mockSuccess).toHaveBeenCalledWith("card.shareSuccess");
    expect(container.querySelector("a button")).toBeNull();
});

test("clipboard failure gives localized feedback", async () => {
    mockCopy.mockRejectedValueOnce(new Error("denied"));
    await render();
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="card.share Inventory"]')!.click());
    expect(mockToastError).toHaveBeenCalledWith("card.shareError");
    expect(mockSuccess).not.toHaveBeenCalled();
});

test.each([true, false])("browsers without Clipboard API use the existing fallback (success: %s)", async (success) => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    const copy = jest.fn().mockReturnValue(success);
    Object.defineProperty(document, "execCommand", { configurable: true, value: copy });
    await render();
    const share = container.querySelector<HTMLButtonElement>('button[aria-label="card.share Inventory"]')!;
    share.focus();
    await act(async () => share.click());
    expect(copy).toHaveBeenCalledWith("copy");
    expect(document.querySelector("textarea")).toBeNull();
    expect(document.activeElement).toBe(share);
    expect(success ? mockSuccess : mockToastError).toHaveBeenCalledWith(success ? "card.shareSuccess" : "card.shareError");
});

test("failed requests offer a retry and keep search available", async () => {
    mockError = new Error("offline");
    await render();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("error");
    expect(container.querySelector("input")).not.toBeNull();
    await click("retry");
    expect(mockRefetch).toHaveBeenCalledTimes(1);
});

test("tag request failure retains categories resolved from system data", async () => {
    mockTagsError = new Error("offline");
    await render();
    await click("Developer");
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(container.textContent).toContain("filters.unavailable");
});

test("loading is announced without displaying an empty state", async () => {
    mockLoading = true;
    await render();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.querySelector('[role="status"]')?.textContent).toBe("loading");
    expect(container.textContent).not.toContain("empty.title");
});

test.each(["reduced motion", "data saver"])("%s uses the poster without requesting video", async (preference) => {
    mockReducedMotion = preference === "reduced motion";
    mockSaveData = preference === "data saver";
    await render();
    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector('[style*="marketplace-placeholder.jpg"]')).not.toBeNull();
    expect(container.querySelector("form")).not.toBeNull();
});

test("video errors fall back to the poster while leaving search usable", async () => {
    await render();
    const video = container.querySelector("video")!;
    expect(video.autoplay).toBe(true);
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    await act(async () => video.dispatchEvent(new Event("error")));
    expect(container.querySelector("video")).toBeNull();
    await search("Inventory");
    expect(container.querySelectorAll("article")).toHaveLength(1);
});

test("the background video can be paused and resumed with the accessible control", async () => {
    await render();
    const video = container.querySelector("video")!;
    let paused = false;
    Object.defineProperty(video, "paused", { configurable: true, get: () => paused });
    video.pause = jest.fn(() => { paused = true; video.dispatchEvent(new Event("pause")); });
    video.play = jest.fn(async () => { paused = false; video.dispatchEvent(new Event("play")); });
    await act(async () => video.dispatchEvent(new Event("play")));
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="hero.pauseVideo"]')!.click());
    expect(video.pause).toHaveBeenCalledTimes(1);
    expect(container.querySelector('button[aria-label="hero.playVideo"]')).not.toBeNull();
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="hero.playVideo"]')!.click());
    expect(video.play).toHaveBeenCalledTimes(1);
    expect(container.querySelector('button[aria-label="hero.pauseVideo"]')).not.toBeNull();
});
