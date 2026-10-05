import { SupabaseClient } from "@supabase/supabase-js";
import { Database, Tables } from "@/shared/types/database.types";

type Block = Tables<"blocks">;
type BlockInsert = Database["public"]["Tables"]["blocks"]["Insert"];
type BlockUpdate = Database["public"]["Tables"]["blocks"]["Update"];

// ============================================================================
// Read Operations
// ============================================================================

/**
 * Get all approved blocks (public marketplace)
 */
export async function getApprovedBlocks(
  supabase: SupabaseClient<Database>,
  options?: {
    category?: string;
    limit?: number;
    offset?: number;
  }
) {
  let query = supabase
    .from("blocks")
    .select("*")
    .eq("status", "approved")
    .order("install_count", { ascending: false });

  if (options?.category) {
    query = query.eq("category", options.category);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  if (options?.offset) {
    query = query.range(
      options.offset,
      options.offset + (options.limit || 10) - 1
    );
  }

  const { data, error } = await query;

  if (error) throw error;
  return data;
}

/**
 * Get a single block by ID
 */
export async function getBlockById(
  supabase: SupabaseClient<Database>,
  blockId: string
) {
  const { data, error } = await supabase
    .from("blocks")
    .select("*")
    .eq("id", blockId)
    .single();

  if (error) throw error;
  return data;
}

/**
 * Get a single block by type
 */
export async function getBlockByType(
  supabase: SupabaseClient<Database>,
  type: string
) {
  const { data, error } = await supabase
    .from("blocks")
    .select("*")
    .eq("type", type)
    .eq("status", "approved")
    .single();

  if (error) throw error;
  return data;
}

/**
 * Get blocks created by a specific creator
 */
export async function getBlocksByCreator(
  supabase: SupabaseClient<Database>,
  creatorId: string
) {
  const { data, error } = await supabase
    .from("blocks")
    .select("*")
    .eq("creator_id", creatorId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

/**
 * Search blocks by label or description
 */
export async function searchBlocks(
  supabase: SupabaseClient<Database>,
  searchTerm: string,
  options?: {
    limit?: number;
    offset?: number;
  }
) {
  const { data, error } = await supabase
    .from("blocks")
    .select("*")
    .eq("status", "approved")
    .or(`label.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%`)
    .order("install_count", { ascending: false })
    .limit(options?.limit || 20)
    .range(
      options?.offset || 0,
      (options?.offset || 0) + (options?.limit || 20) - 1
    );

  if (error) throw error;
  return data;
}

// ============================================================================
// Write Operations
// ============================================================================

/**
 * Create a new block (creator API)
 */
export async function createBlock(
  supabase: SupabaseClient<Database>,
  block: BlockInsert
) {
  const { data, error } = await supabase
    .from("blocks")
    .insert(block)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Update an existing block (only pending blocks by creator)
 */
export async function updateBlock(
  supabase: SupabaseClient<Database>,
  blockId: string,
  updates: BlockUpdate
) {
  const { data, error } = await supabase
    .from("blocks")
    .update(updates)
    .eq("id", blockId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Delete a block (only pending blocks by creator)
 */
export async function deleteBlock(
  supabase: SupabaseClient<Database>,
  blockId: string
) {
  const { error } = await supabase.from("blocks").delete().eq("id", blockId);

  if (error) throw error;
}

// ============================================================================
// Admin Operations (for approval workflow)
// ============================================================================

/**
 * Approve a block (admin only)
 */
export async function approveBlock(
  supabase: SupabaseClient<Database>,
  blockId: string
) {
  const { data, error } = await supabase
    .from("blocks")
    .update({ status: "approved" })
    .eq("id", blockId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Reject a block (admin only)
 */
export async function rejectBlock(
  supabase: SupabaseClient<Database>,
  blockId: string
) {
  const { data, error } = await supabase
    .from("blocks")
    .update({ status: "rejected" })
    .eq("id", blockId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Get all pending blocks (admin only)
 */
export async function getPendingBlocks(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("blocks")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}
