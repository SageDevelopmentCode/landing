import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/app/lib/supabase-server";

/**
 * Applications waiting for review (status `in_review`). Shared by the admin layout (sidebar badge)
 * and the Dashboard ("Needs you"); `cache` makes it one query per request.
 * Only call it after the super-admin check in the layout has passed.
 */
export const getPendingApplicationsCount = cache(async (): Promise<number> => {
  const { count } = await createAdminClient()
    .schema("parent_app")
    .from("applications")
    .select("id", { count: "exact", head: true })
    .eq("status", "in_review");
  return count ?? 0;
});
