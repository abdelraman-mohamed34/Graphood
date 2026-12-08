import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { proxy } from "@/proxy";

jest.mock("next-intl/middleware", () => () => (request: NextRequest) =>
    NextResponse.next({ request: { headers: request.headers } }),
);
jest.mock("@/i18n/routing", () => ({ routing: { locales: ["ar", "en"], defaultLocale: "en" } }));
jest.mock("@supabase/ssr", () => ({ createServerClient: jest.fn() }));

const getUser = jest.fn();

beforeEach(() => {
    jest.clearAllMocks();
    getUser.mockResolvedValue({ data: { user: null } });
    jest.mocked(createServerClient).mockReturnValue({
        auth: { getUser },
        from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null }) }) }) }),
    } as unknown as ReturnType<typeof createServerClient>);
});

test.each([
    "/ar/missing-page",
    "/en/missing-page/child",
    "/missing-page",
    "/ar/admin/missing-page",
    "/en/developer/missing-page",
    "/ar/example/dashboard/missing-page",
    "/en/workspaces/missing-page",
    "/ar/not-found",
])("unknown URL %s reaches the router without an authentication redirect", async (pathname) => {
    const response = await proxy(new NextRequest(`http://localhost:3000${pathname}`));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(createServerClient).not.toHaveBeenCalled();
});

test.each([
    "/workspaces", "/onboarding", "/settings", "/settings/profile", "/reset-password", "/forgot_password",
    "/admin/systems", "/admin/systems/system-id/review", "/admin/staff", "/admin/logs",
    "/developer/systems", "/developer/systems/add", "/developer/systems/system-id",
    "/developer/systems/system-id/api-keys", "/developer/systems/system-id/coupons",
    "/example/dashboard", "/example/dashboard/quickview", "/example/dashboard/help",
    "/example/dashboard/members", "/example/dashboard/members/invite",
    "/example/dashboard/subscription", "/example/dashboard/settings",
    "/example/edit", "/example/edit/nested/page",
])("private page %s still redirects visitors to login", async (pathname) => {
    const response = await proxy(new NextRequest(`http://localhost:3000/ar${pathname}`));
    expect(response.headers.get("location")).toBe(`http://localhost:3000/ar/login?next=${encodeURIComponent(`/ar${pathname}`)}`);
    expect(getUser).toHaveBeenCalledTimes(1);
});

test.each(["/ar/login/missing-page", "/en/register/missing-page"])("signed-in visitors to %s are not redirected to workspaces", async (pathname) => {
    getUser.mockResolvedValue({ data: { user: { id: "user-id" } } });
    const response = await proxy(new NextRequest(`http://localhost:3000${pathname}`));
    expect(response.headers.get("location")).toBeNull();
});

test("tenant storefront URLs keep their existing rewrite", async () => {
    const response = await proxy(new NextRequest("http://example.localhost:3000/missing-page"));
    expect(response.headers.get("x-middleware-rewrite")).toBe("http://example.localhost:3000/tenants/example/missing-page");
    expect(createServerClient).not.toHaveBeenCalled();
});

test("tenant root is internally rewritten to the tenant upstream proxy", async () => {
    const response = await proxy(new NextRequest("http://example.localhost:3000/"));
    expect(response.headers.get("x-middleware-rewrite")).toBe("http://example.localhost:3000/tenants/example/__graphood_root__");
    expect(createServerClient).not.toHaveBeenCalled();
});
