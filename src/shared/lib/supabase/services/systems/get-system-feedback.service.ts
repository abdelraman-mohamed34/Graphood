import type { SupabaseClient } from "@supabase/supabase-js";

export type SystemFeedback = {
  purchaseCount: number;
  likeCount: number;
  averageRating: number;
  reviewCount: number;
  reviews: Array<{ id: string; rating: number; comment: string; created_at: string }>;
};

export async function getSystemFeedback(systemId: string, supabase: SupabaseClient): Promise<SystemFeedback> {
  const [orders, likes, reviews] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("system_id", systemId).eq("status", "PAID"),
    supabase.from("system_likes").select("system_id", { count: "exact", head: true }).eq("system_id", systemId),
    supabase.from("system_reviews").select("id, rating, comment, created_at", { count: "exact" }).eq("system_id", systemId).eq("is_visible", true).order("created_at", { ascending: false }).limit(50),
  ]);
  if (orders.error) throw orders.error;
  if (likes.error) throw likes.error;
  if (reviews.error) throw reviews.error;
  const rows = (reviews.data ?? []) as SystemFeedback["reviews"];
  return {
    purchaseCount: orders.count ?? 0,
    likeCount: likes.count ?? 0,
    averageRating: rows.length ? Number((rows.reduce((sum, row) => sum + row.rating, 0) / rows.length).toFixed(1)) : 0,
    reviewCount: reviews.count ?? rows.length,
    reviews: rows,
  };
}
