jest.mock("@/shared/lib/supabase/admin", () => ({ createAdminClient: jest.fn() }));
jest.mock("@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service", () => ({ getTenantBySlug: jest.fn() }));
jest.mock("@/shared/lib/supabase/services/tenants/tenant-site-page.service", () => ({ getTenantSitePage: jest.fn() }));

import { GET } from "@/app/api/tenants/[tenant]/site/route";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import { getTenantSitePage } from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";

describe("public tenant site API", () => {
  it("returns published_data only", async () => {
    (createAdminClient as jest.Mock).mockReturnValue({});
    (getTenantBySlug as jest.Mock).mockResolvedValue({ id: "tenant-a", slug: "tenant-a", status: "ACTIVE" });
    (getTenantSitePage as jest.Mock).mockResolvedValue({ published_data: { version: 1, root: {}, content: [{ type: "Hero", id: "published", props: { title: "Published" } }] }, draft_data: { version: 1, root: {}, content: [{ type: "Hero", id: "draft", props: { title: "Secret draft" } }] }, published_at: "2026-09-22T00:00:00.000Z" });
    const response = await GET(new Request("https://graphood.com/api/tenants/tenant-a/site"), { params: Promise.resolve({ tenant: "tenant-a" }) });
    const body = await response.json();
    expect(body.data.content[0].id).toBe("published");
    expect(JSON.stringify(body)).not.toContain("Secret draft");
    expect(body).not.toHaveProperty("draft_data");
  });
});