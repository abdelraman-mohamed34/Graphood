"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/shared/lib/auth/requires/require-user";
import { requireMembership } from "@/shared/lib/auth/requires/require-membership";
import { hasPermission } from "@/shared/lib/auth/requires/require-permission";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { publishTenantSiteDraft } from "@/shared/lib/supabase/services/tenants/tenant-site-page.service";

const inputSchema = z.object({
  tenantSlug: z.string().trim().toLowerCase().min(3).max(100).regex(/^[a-z0-9-]+$/),
  locale: z.enum(["ar", "en"]),
}).strict();

export async function publishSiteAction(input: unknown) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "The publish request is invalid." } as const;
  }

  try {
    const { user, supabase } = await requireUser(parsed.data.locale);
    const membership = await requireMembership({
      supabase,
      tenantSlug: parsed.data.tenantSlug,
      userId: user.id,
      redirectTo: `/${parsed.data.locale}/workspaces?error=unauthorized`,
    });

    if (!hasPermission(membership, "tenant.manage")) {
      return { success: false, message: "You do not have permission to publish this site." } as const;
    }

    const page = await publishTenantSiteDraft(createAdminClient(), {
      tenantId: membership.tenant_id,
      userId: user.id,
    });
    if (!page) {
      return { success: false, message: "Save a site draft before publishing." } as const;
    }

    revalidatePath(`/api/tenants/${parsed.data.tenantSlug}/site`);
    return { success: true, page, message: "Site published successfully." } as const;
  } catch (error) {
    console.error("Publish tenant site action failed", {
      tenantSlug: parsed.data.tenantSlug,
      error,
    });
    return { success: false, message: "The site could not be published." } as const;
  }
}
