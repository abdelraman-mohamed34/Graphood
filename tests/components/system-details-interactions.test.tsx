/** @jest-environment jsdom */

import { act, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CheckoutButton from "@/app/[locale]/(main)/marketplace/systems/[system_id]/_components/check-out-btn";
import SystemFeedback from "@/app/[locale]/(main)/marketplace/systems/[system_id]/_components/system-feedback";

let mockUser: { id: string } | null = null;
let mockAuthLoading = false;
let mockAccessLoading = false;
let mockAccess: { tenantSlug: string; licenseType: string } | null = null;
const mockPush = jest.fn();
const mockToastError = jest.fn();
const mockGetFeedback = jest.fn();
const mockSaveReview = jest.fn();
const mockToggleLike = jest.fn();

jest.mock("next-intl", () => ({
    useTranslations: () => (key: string) => key,
    useFormatter: () => ({ number: (value: number) => String(value) }),
}));
jest.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/shared/lib/auth/auth-context", () => ({ useAuth: () => ({ user: mockUser, isLoading: mockAuthLoading }) }));
jest.mock("@/shared/lib/hooks/billings/use-marketplace-access", () => ({ useMarketplaceAccess: () => ({ data: mockAccess, isLoading: mockAccessLoading }) }));
jest.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => mockToastError(...args) } }));
jest.mock("@/shared/_components/animated-cta", () => ({
    __esModule: true,
    default: ({ children, isLoading, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { isLoading?: boolean }) => <button {...props} aria-busy={isLoading}>{children}</button>,
}));
jest.mock("@/shared/lib/actions/systems/system-feedback.actions", () => ({
    getSystemFeedbackAction: (...args: unknown[]) => mockGetFeedback(...args),
    saveSystemReviewAction: (...args: unknown[]) => mockSaveReview(...args),
    toggleSystemLikeAction: (...args: unknown[]) => mockToggleLike(...args),
}));

let container: HTMLDivElement;
let root: Root;
let client: QueryClient;
const feedback = { purchaseCount: 3, likeCount: 2, averageRating: 4, reviewCount: 1, reviews: [{ id: "review", rating: 4, comment: "Useful system", created_at: "2026-01-01" }] };

beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    jest.clearAllMocks();
    mockUser = null;
    mockAuthLoading = false;
    mockAccessLoading = false;
    mockAccess = null;
    mockGetFeedback.mockReset().mockResolvedValue(feedback);
    mockSaveReview.mockReset().mockResolvedValue({ success: true });
    mockToggleLike.mockReset().mockResolvedValue({ success: true });
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => root.unmount());
    client.clear();
    container.remove();
});

async function render(content: ReactNode) {
    await act(async () => root.render(<QueryClientProvider client={client}>{content}</QueryClientProvider>));
}
async function settle() {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
}
async function click(label: string) {
    const button = Array.from(container.querySelectorAll("button")).find((item) => item.textContent?.includes(label))!;
    expect(button).toBeDefined();
    await act(async () => button.click());
    await settle();
}
async function comment(value: string) {
    await act(async () => {
        const textarea = container.querySelector("textarea")!;
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(textarea, value);
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
}

test("a guest receives the localized sign-in feedback before checkout", async () => {
    await render(<CheckoutButton systemId="system" />);
    await click("getNow");
    expect(mockToastError).toHaveBeenCalledWith("signInRequired");
    expect(mockPush).not.toHaveBeenCalled();
});

test("a new customer opens the existing checkout route", async () => {
    mockUser = { id: "user" };
    await render(<CheckoutButton systemId="system" />);
    await click("getNow");
    expect(mockPush).toHaveBeenCalledWith("/marketplace/systems/system/get");
});

test("an owned license opens its workspace while subscriptions open upgrades", async () => {
    mockUser = { id: "user" };
    mockAccess = { tenantSlug: "my-team", licenseType: "RESELLER" };
    await render(<CheckoutButton systemId="system" />);
    await click("openWorkspace");
    expect(mockPush).toHaveBeenLastCalledWith("/my-team/dashboard/quickview");
    mockAccess = { tenantSlug: "my-team", licenseType: "SUBSCRIPTION" };
    await render(<CheckoutButton systemId="system" />);
    await click("upgradePlan");
    expect(mockPush).toHaveBeenLastCalledWith("/marketplace/systems/system/get");
});

test("checkout stays disabled until auth and access are resolved", async () => {
    mockAuthLoading = true;
    await render(<CheckoutButton systemId="system" />);
    expect(container.querySelector("button")?.disabled).toBe(true);
    mockAuthLoading = false;
    mockAccessLoading = true;
    await render(<CheckoutButton systemId="system" />);
    expect(container.querySelector("button")?.disabled).toBe(true);
});

test("a failed feedback request shows retry without fabricated empty reviews", async () => {
    mockGetFeedback.mockRejectedValueOnce(new Error("Offline"));
    await render(<SystemFeedback systemId="system" />);
    await settle();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("loadError");
    expect(container.textContent).not.toContain("empty");
    await click("retry");
    expect(container.textContent).toContain("Useful system");
});

test("a rejected review retains the draft and does not invalidate feedback", async () => {
    mockSaveReview.mockResolvedValueOnce({ success: false, error: "purchaseRequired" });
    await render(<SystemFeedback systemId="system" />);
    await settle();
    await comment("Keep this draft");
    await click("submit");
    expect(mockSaveReview).toHaveBeenCalledWith({ systemId: "system", rating: 5, comment: "Keep this draft" });
    expect(container.querySelector("textarea")?.value).toBe("Keep this draft");
    expect(container.querySelector('[role="alert"]')?.textContent).toBe("errors.purchaseRequired");
    expect(mockGetFeedback).toHaveBeenCalledTimes(1);
});

test("a successful review clears the draft and refreshes only its system feedback", async () => {
    const invalidate = jest.spyOn(client, "invalidateQueries");
    await render(<SystemFeedback systemId="system" />);
    await settle();
    await comment("Great system");
    await click("submit");
    expect(container.querySelector("textarea")?.value).toBe("");
    expect(container.querySelector('[role="status"]')?.textContent).toBe("saved");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["systems", "system", "feedback"] });
});

test("a transport failure retains the draft and a rejected like shows its reason", async () => {
    mockSaveReview.mockRejectedValueOnce(new Error("Offline"));
    mockToggleLike.mockResolvedValueOnce({ success: false, error: "signInRequired" });
    await render(<SystemFeedback systemId="system" />);
    await settle();
    await comment("Try later");
    await click("submit");
    expect(container.querySelector("textarea")?.value).toBe("Try later");
    expect(container.textContent).toContain("requestError");
    await click("likes");
    expect(container.textContent).toContain("errors.signInRequired");
});
