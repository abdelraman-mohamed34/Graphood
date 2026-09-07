import type { SupabaseClient } from "@supabase/supabase-js";

export async function hasPaidSystemOrder(supabase: SupabaseClient, profileId: string, systemId: string) {
  const { data, error } = await supabase.from("orders").select("id").eq("profile_id", profileId).eq("system_id", systemId).eq("status", "PAID").limit(1).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function saveSystemReview(supabase: SupabaseClient, input: { systemId: string; profileId: string; rating: number; comment: string }) {
  const { data, error } = await supabase.from("system_reviews").upsert({ ...input, is_visible: true, updated_at: new Date().toISOString() }, { onConflict: "system_id,profile_id" }).select("id, rating, comment, created_at").single();
  if (error) throw error;
  return data;
}

export async function toggleSystemLike(supabase: SupabaseClient, input: { systemId: string; profileId: string }) {
  const existing = await supabase.from("system_likes").select("system_id").eq("system_id", input.systemId).eq("profile_id", input.profileId).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) {
    const { error } = await supabase.from("system_likes").delete().eq("system_id", input.systemId).eq("profile_id", input.profileId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from("system_likes").insert(input);
  if (error) throw error;
  return true;
}
