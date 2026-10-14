/** @jest-environment jsdom */

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import RegisterForm from "@/app/[locale]/(auth)/register/_components/RegisterForm";

const mockSignUp = jest.fn();
const mockOAuth = jest.fn();
const mockTranslate = (key: string) => key;
let mockRegisterLoading = false;
let mockOAuthLoading = false;

jest.mock("next-intl", () => ({ useTranslations: () => mockTranslate }));
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("token=invite%2Btoken&tenant=demo"),
}));
jest.mock("@/shared/lib/hooks/auth/use-register", () => ({
  useRegister: () => ({
    signUpWithPassword: mockSignUp,
    signInWithProvider: mockOAuth,
    isRegisterLoading: mockRegisterLoading,
    isOAuthLoading: mockOAuthLoading,
  }),
}));
jest.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string | { pathname: string; query: Record<string, string> }; children: ReactNode }) => (
    <a href={typeof href === "string" ? href : `${href.pathname}?${new URLSearchParams(href.query)}`}>{children}</a>
  ),
}));
jest.mock("@/shared/_components/animated-cta", () => ({
  __esModule: true,
  default: ({ children, type, disabled, isLoading }: { children: ReactNode; type: "submit"; disabled: boolean; isLoading: boolean }) => (
    <button type={type} disabled={disabled || isLoading}>{children}</button>
  ),
}));
jest.mock("@/app/[locale]/(auth)/login/_components/GoogleBtn", () => ({
  __esModule: true,
  default: ({ label, disabled, isLoading, onClick }: { label: string; disabled: boolean; isLoading: boolean; onClick: () => void }) => (
    <button type="button" disabled={disabled || isLoading} onClick={onClick}>{label}</button>
  ),
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  mockSignUp.mockReset().mockResolvedValue({});
  mockOAuth.mockReset();
  mockRegisterLoading = false;
  mockOAuthLoading = false;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<RegisterForm />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

async function fillForm(confirmation = "example-password") {
  const values = {
    first_name: "Amal",
    last_name: "Hassan",
    email: "amal@example.com",
    password: "example-password",
    confirm_password: confirmation,
  };
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  for (const [name, value] of Object.entries(values)) {
    await act(async () => {
      const input = container.querySelector<HTMLInputElement>(`#${name}`)!;
      setValue.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
}

async function submitForm() {
  await act(async () => {
    container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
}

test("mismatched passwords prevent account creation and explain the error inline", async () => {
  await fillForm("different-password");
  await submitForm();
  expect(mockSignUp).not.toHaveBeenCalled();
  expect(container.querySelector("#confirm_password-error")?.textContent).toBe("validation.passwordMatch");
  expect(container.querySelector("#confirm_password")?.getAttribute("aria-invalid")).toBe("true");
});

test("matching passwords submit only the existing registration fields", async () => {
  await fillForm();
  await submitForm();
  expect(mockSignUp).toHaveBeenCalledTimes(1);
  expect(mockSignUp).toHaveBeenCalledWith({
    first_name: "Amal",
    last_name: "Hassan",
    email: "amal@example.com",
    password: "example-password",
  });
});

test("the login link preserves and encodes the invitation context", () => {
  expect(container.querySelector("a")?.getAttribute("href")).toBe("/login?token=invite%2Btoken&tenant=demo");
});

test.each(["password", "google"])("pending %s registration disables both sign-up methods and inputs", async (method) => {
  mockRegisterLoading = method === "password";
  mockOAuthLoading = method === "google";
  await act(async () => root.render(<RegisterForm />));
  expect(container.querySelector<HTMLInputElement>("#email")?.matches(":disabled")).toBe(true);
  const buttons = [...container.querySelectorAll<HTMLButtonElement>("button")];
  expect(buttons.every((button) => button.matches(":disabled"))).toBe(true);
});

test("a failed registration keeps the entered data and displays a localized retry message", async () => {
  mockSignUp.mockRejectedValue(new Error("Registration failed"));
  await fillForm();
  await submitForm();
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("registrationError");
  expect(container.querySelector<HTMLInputElement>("#email")?.value).toBe("amal@example.com");
});
