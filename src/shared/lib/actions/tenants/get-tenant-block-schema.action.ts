"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import { getTenantBySlug } from "@/shared/lib/supabase/services/tenants/get-tenant-by-slug.service";
import { getTenantBlockSchemaService } from "@/shared/lib/supabase/services/tenants/tenant-block-registry.service";
import {
  defaultGraphoodSiteSchema,
} from "@/shared/lib/tenant-site/schema-validation";
import type { GraphoodSiteSchema } from "@/shared/lib/tenant-site/schema-types";

const tenantSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(100)
  .regex(/^[a-z0-9-]+$/);

export async function getTenantBlockSchemaAction(
  tenantSlug: string,
): Promise<GraphoodSiteSchema> {
  const parsedSlug = tenantSlugSchema.safeParse(tenantSlug);
  if (!parsedSlug.success) return defaultGraphoodSiteSchema;

  try {
    const supabase = await createSupabaseServerClient();
    const tenant = await getTenantBySlug(supabase, parsedSlug.data);

    if (!tenant || tenant.status !== "ACTIVE") {
      return defaultGraphoodSiteSchema;
    }

    const record = await getTenantBlockSchemaService(supabase, tenant.id);
    return record?.schema.length ? record.schema : defaultGraphoodSiteSchema;
  } catch (error) {
    console.error("Tenant block schema action failed", {
      tenantSlug: parsedSlug.data,
      error,
    });
    return defaultGraphoodSiteSchema;
  }
}
