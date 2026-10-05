import { SupabaseClient } from "@supabase/supabase-js";
import { Database, Tables } from "@/shared/types/database.types";

type TenantEnabledBlock = Tables<"tenant_enabled_blocks">;
type TenantEnabledBlockInsert = Database["public"]["Tables"]["tenant_enabled_blocks"]["Insert"];

// ============================================================================
// Read Operations
// ============================================================================

/**
 * Get all enabled blocks for a tenant with full block details
 */
export async function getTenantEnabledBlocks(
  supabase: SupabaseClient<Database>,
  tenantId: string
) {
  const { data, error } = await supabase
    .from("tenant_enabled_blocks")
    .select(
      `
      *,
      blocks:block_id (
        id,
        type,
        label,
        description,
        category,
        schema,
        default_props,
        component_code,
        preview_url,
        version,
        pricing_model,
        price_cents,
        install_count,
        rating
      )
    `
    )
    .eq("tenant_id", tenantId)
    .order("installed_at", { ascending: false });

  if (error) throw error;
  return data;
}

/**
 * Get enabled block types for a tenant (for editor config)
 */
export async function getTenantEnabledBlockTypes(
  supabase: SupabaseClient<Database>,
  tenantId: string
): Promise<string[]> {
  const { data, error } = await supabase
    .from("tenant_enabled_blocks")
    .select("blocks:block_id(type)")
    .eq("tenant_id", tenantId);

  if (error) throw error;

  return data
    .map((item) => (item.blocks as any)?.type)
    .filter((type): type is string => typeof type === "string");
}

/**
 * Check if a specific block is enabled for a tenant
 */
export async function isBlockEnabledForTenant(
  supabase: SupabaseClient<Database>,
  tenantId: string,
  blockId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("tenant_enabled_blocks")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("block_id", blockId)
    .maybeSingle();

  if (error) throw error;
  return data !== null;
}

/**
 * Get a single enabled block with overrides
 */
export async function getTenantEnabledBlock(
  supabase: SupabaseClient<Database>,
  tenantId: string,
  blockId: string
) {
  const { data, error } = await supabase
    .from("tenant_enabled_blocks")
    .select(
      `
      *,
      blocks:block_id (*)
    `
    )
    .eq("tenant_id", tenantId)
    .eq("block_id", blockId)
    .single();

  if (error) throw error;
  return data;
}

// ============================================================================
// Write Operations
// ============================================================================

/**
 * Enable a block for a tenant (install)
 */
export async function enableBlockForTenant(
  supabase: SupabaseClient<Database>,
  data: TenantEnabledBlockInsert
) {
  const { data: result, error } = await supabase
    .from("tenant_enabled_blocks")
    .insert(data)
    .select()
    .single();

  if (error) throw error;
  return result;
}

/**
 * Disable a block for a tenant (uninstall)
 */
export async function disableBlockForTenant(
  supabase: SupabaseClient<Database>,
  tenantId: string,
  blockId: string
) {
  const { error } = await supabase
    .from("tenant_enabled_blocks")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("block_id", blockId);

  if (error) throw error;
}

/**
 * Update field overrides for an enabled block
 */
export async function updateTenantBlockOverrides(
  supabase: SupabaseClient<Database>,
  tenantId: string,
  blockId: string,
  fieldOverrides: Record<string, unknown>
) {
  const { data, error } = await supabase
    .from("tenant_enabled_blocks")
    .update({ field_overrides: fieldOverrides })
    .eq("tenant_id", tenantId)
    .eq("block_id", blockId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Bulk enable blocks for a tenant
 */
export async function bulkEnableBlocks(
  supabase: SupabaseClient<Database>,
  tenantId: string,
  blockIds: string[]
) {
  const inserts: TenantEnabledBlockInsert[] = blockIds.map((blockId) => ({
    tenant_id: tenantId,
    block_id: blockId,
    field_overrides: {},
  }));

  const { data, error } = await supabase
    .from("tenant_enabled_blocks")
    .insert(inserts)
    .select();

  if (error) throw error;
  return data;
}

/**
 * Get count of tenants using a specific block
 */
export async function getBlockInstallCount(
  supabase: SupabaseClient<Database>,
  blockId: string
): Promise<number> {
  const { count, error } = await supabase
    .from("tenant_enabled_blocks")
    .select("*", { count: "exact", head: true })
    .eq("block_id", blockId);

  if (error) throw error;
  return count || 0;
}
