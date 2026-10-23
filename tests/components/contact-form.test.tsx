/** @jest-environment jsdom */

import { act, type ButtonHTMLAttributes } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ContactForm from "@/app/[locale]/(main)/contact/_components/contact-form";

const mockSubmit = jest.fn();
const mockSuccess = jest.fn();
const mockError = jest.fn();

jest.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
jest.mock("@/shared/lib/actions/contact/submit-contact.action", () => ({ submitContactAction: (...args: unknown[]) => mockSubmit(...args) }));
jest.mock("sonner", () => ({ toast: { success: (...args: unknown[]) => mockSuccess(...args), error: (...args: unknown[]) => mockError(...args) } }));
jest.mock("@/shared/_components/animated-cta", () => ({
    __esModule: true,
    default: ({ children, isLoading, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { isLoading?: boolean }) => <button {...props} aria-busy={isLoading}>{children}</button>,
}));

let container: HTMLDivElement;
let root: Root;
let client: QueryClient;

beforeEach(async () => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    jest.clearAllMocks();
    mockSubmit.mockReset().mockResolvedValue({ success: true });
    client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<QueryClientProvider client={client}><ContactForm /></QueryClientProvider>));
});

afterEach(async () => {
    await act(async () => root.unmount());
    client.clear();
    container.remove();
});

async function setField(id: string, value: string) {
    await act(async () => {
        const field = container.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`)!;
        const prototype = field.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(field, value);
        field.dispatchEvent(new Event("input", { bubbles: true }));
    });
}
async function fillForm() {
    await setField("contact-name", "  Test Person  ");
    await setField("contact-email", "person@example.com");
    await setField("contact-subject", "  Workspace question  ");
    await setField("contact-message", "  I would like help choosing a system.  ");
}
async function submit() {
    await act(async () => { container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
}

test("invalid fields show localized inline errors and focus the first field without sending", async () => {
    await submit();
    expect(mockSubmit).not.toHaveBeenCalled();
    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(4);
    expect(document.activeElement?.id).toBe("contact-name");
    expect(container.querySelector("#contact-email")?.getAttribute("aria-describedby")).toBe("contact-email-error");
    expect(container.querySelector("#contact-message-error")?.textContent).toBe("fieldsValidation.message");
});

test("a successful request sends trimmed values with optional phone and resets the form", async () => {
    await fillForm();
    await submit();
    expect(mockSubmit).toHaveBeenCalledWith({ fullName: "Test Person", email: "person@example.com", phone: "", category: "general", subject: "Workspace question", message: "I would like help choosing a system.", website: "" });
    expect(mockSuccess).toHaveBeenCalledWith("success");
    expect(container.querySelector<HTMLTextAreaElement>("textarea")?.value).toBe("");
    expect(container.querySelector('[role="status"]')?.textContent).toBe("success");
});

test.each(["SEND_FAILED", "INVALID"])("a %s response keeps the draft and explains the failure", async (code) => {
    mockSubmit.mockResolvedValueOnce({ success: false, code });
    await fillForm();
    await submit();
    expect(container.querySelector<HTMLTextAreaElement>("textarea")?.value).toContain("help choosing a system");
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(code === "INVALID" ? "validation" : "error");
    expect(mockSuccess).not.toHaveBeenCalled();
});

test("a transport failure releases the form and allows a manual retry without losing the draft", async () => {
    mockSubmit.mockRejectedValueOnce(new Error("Offline"));
    await fillForm();
    await submit();
    expect(container.querySelector("fieldset")?.disabled).toBe(false);
    expect(container.querySelector<HTMLTextAreaElement>("textarea")?.value).toContain("help choosing a system");
    expect(mockError).toHaveBeenCalledWith("error");
    expect(mockSubmit).toHaveBeenCalledTimes(1);
    await submit();
    expect(mockSubmit).toHaveBeenCalledTimes(2);
    expect(mockSuccess).toHaveBeenCalledWith("success");
});

test("a pending request disables editing and blocks duplicate submissions", async () => {
    let resolveRequest!: (result: { success: boolean }) => void;
    mockSubmit.mockImplementationOnce(() => new Promise((resolve) => { resolveRequest = resolve; }));
    await fillForm();
    await submit();
    expect(container.querySelector("fieldset")?.disabled).toBe(true);
    expect(container.querySelector("button")?.disabled).toBe(true);
    expect(container.querySelector("button")?.textContent).toBe("sending");
    await submit();
    expect(mockSubmit).toHaveBeenCalledTimes(1);
    await act(async () => resolveRequest({ success: true }));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(container.querySelector("fieldset")?.disabled).toBe(false);
});

test("the honeypot is inaccessible and filled values are rejected before sending", async () => {
    await fillForm();
    const trap = container.querySelector<HTMLInputElement>('input[name="website"]')!;
    expect(trap.getAttribute("aria-hidden")).toBe("true");
    expect(trap.tabIndex).toBe(-1);
    await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(trap, "spam");
        trap.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await submit();
    expect(mockSubmit).not.toHaveBeenCalled();
});
