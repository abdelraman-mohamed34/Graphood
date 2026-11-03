"use server";

import { z } from "zod";
import { fetchUser } from "@/shared/lib/supabase/services/auth/user/fetch-user.service";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getSystemFeedback } from "@/shared/lib/supabase/services/systems/get-system-feedback.service";
import { hasPaidSystemOrder, saveSystemReview, toggleSystemLike } from "@/shared/lib/supabase/services/systems/system-feedback.service";

const systemId = z.string().uuid();
const reviewInput = z.object({ systemId, rating: z.number().int().min(1).max(5), comment: z.string().trim().min(1).max(2000) });

export async function getSystemFeedbackAction(id: string) {
  const parsed = systemId.safeParse(id);
  if (!parsed.success) throw new Error("Invalid system id");
  const admin = createAdminClient();
  const { data: system, error } = await admin
    .from("systems")
    .select("id")
    .eq("id", parsed.data)
    .eq("status", "ACTIVE")
    .eq("is_public", true)
    .maybeSingle();
  if (error) throw error;
  if (!system) throw new Error("System not found");
  return getSystemFeedback(parsed.data, admin);
}

export async function saveSystemReviewAction(input: unknown) {
  const parsed = reviewInput.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalidReview" as const };
  const session = await createSupabaseServerClient();
  const user = await fetchUser(session);
  if (!user) return { success: false as const, error: "signInRequired" as const };
  if (!(await hasPaidSystemOrder(session, user.id, parsed.data.systemId))) return { success: false as const, error: "purchaseRequired" as const };
  await saveSystemReview(session, { ...parsed.data, profileId: user.id });
  return { success: true as const };
}

export async function toggleSystemLikeAction(id: string) {
  const parsed = systemId.safeParse(id);
  if (!parsed.success) return { success: false as const, error: "invalidSystem" as const };
  const session = await createSupabaseServerClient();
  const user = await fetchUser(session);
  if (!user) return { success: false as const, error: "signInRequired" as const };
  const liked = await toggleSystemLike(session, { systemId: parsed.data, profileId: user.id });
  return { success: true as const, liked };
}
