import type { SupabaseClient } from "@supabase/supabase-js";
import type { GraphoodSiteSchema } from "@/shared/lib/tenant-site/schema-types";
import {
  parseGraphoodSiteSchema,
} from "@/shared/lib/tenant-site/schema-validation";

type TenantBlockSchemaRow = {
  tenant_id: string;
  schema: unknown;
  updated_at: string | null;
};

export type TenantBlockSchemaRecord = {
  schema: GraphoodSiteSchema;
  updatedAt: string | null;
};

export async function getTenantBlockSchemaService(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<TenantBlockSchemaRecord | null> {
  const { data, error } = await supabase
    .from("tenant_block_schemas")
    .select("tenant_id, schema, updated_at")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (error) {
    console.error("Tenant block schema read failed", {
      tenantId,
      code: error.code,
      message: error.message,
    });
    throw error;
  }

  if (!data) return null;

  const parsed = parseGraphoodSiteSchema((data as TenantBlockSchemaRow).schema);
  if (!parsed) {
    console.error("Tenant block schema failed validation", { tenantId });
    return null;
  }

  return {
    schema: parsed,
    updatedAt: (data as TenantBlockSchemaRow).updated_at,
  };
}

export async function upsertTenantBlockSchemaService(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    schema: GraphoodSiteSchema;
    updatedBy?: string | null;
  },
): Promise<TenantBlockSchemaRecord> {
  const parsed = parseGraphoodSiteSchema(input.schema);
  if (!parsed) {
    throw new Error("Invalid tenant block schema.");
  }
  const { data, error } = await supabase
    .from("tenant_block_schemas")
    .upsert(
      {
        tenant_id: input.tenantId,
        schema: parsed,
        updated_by: input.updatedBy ?? null,
      },
      { onConflict: "tenant_id" },
    )
    .select("tenant_id, schema, updated_at")
    .single();

  if (error) {
    console.error("Tenant block schema write failed", {
      tenantId: input.tenantId,
      code: error.code,
      message: error.message,
    });
    throw error;
  }

  const record = data as TenantBlockSchemaRow;
  return {
    schema: parseGraphoodSiteSchema(record.schema) ?? parsed,
    updatedAt: record.updated_at,
  };
}
