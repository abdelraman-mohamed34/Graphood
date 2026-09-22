import { saveTenantSiteDraft } from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";

function fluent(result: unknown) {
  const q: Record<string, jest.Mock> = {};
  for (const key of ["select", "eq", "maybeSingle", "single", "update", "insert"]) q[key] = jest.fn(() => q);
  q.maybeSingle.mockResolvedValue(result);
  q.single.mockResolvedValue(result);
  return q;
}

describe("tenant site draft isolation and revision control", () => {
  it("scopes both read and write to Tenant A and rejects Tenant B's stale revision", async () => {
    const row = { id: "page-a", tenant_id: "tenant-a-id", draft_data: {}, published_data: {}, revision: 4, published_at: null, published_by: null, updated_at: "2026-09-22T00:00:00.000Z" };
    const read = fluent({ data: row, error: null });
    const write = fluent({ data: null, error: null });
    const latest = fluent({ data: { ...row, revision: 5 }, error: null });
    const from = jest.fn().mockReturnValueOnce(read).mockReturnValueOnce(write).mockReturnValueOnce(latest);
    const supabase = { from } as never;

    await expect(saveTenantSiteDraft(supabase, { tenantId: "tenant-a-id", expectedRevision: 4, data: { version: 1, root: {}, content: [] } as never })).rejects.toMatchObject({ code: "STALE_REVISION", currentRevision: 5 });
    expect(from).toHaveBeenCalledWith("tenant_site_pages");
    expect(read.eq).toHaveBeenCalledWith("tenant_id", "tenant-a-id");
    expect(write.eq).toHaveBeenNthCalledWith(1, "tenant_id", "tenant-a-id");
    expect(write.eq).toHaveBeenNthCalledWith(2, "revision", 4);
    expect(latest.eq).toHaveBeenCalledWith("tenant_id", "tenant-a-id");
  });
});