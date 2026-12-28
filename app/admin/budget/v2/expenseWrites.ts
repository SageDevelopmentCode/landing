import type { TablesUpdate } from "@/app/types/database.types";
import { supabase } from "../parts";

type ExpensePatch = TablesUpdate<{ schema: "budget" }, "expenses">;

/** Row-level security skips rows silently, so "no rows changed" has to count as a failure. */
const NOT_SAVED = "Nothing was changed. The expense may have been deleted, or you may be signed out.";

export async function updateExpense(id: string, patch: ExpensePatch): Promise<{ error: string | null }> {
  const { data, error } = await supabase()
    .schema("budget")
    .from("expenses")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) return { error: error.message };
  return { error: data.length === 1 ? null : NOT_SAVED };
}
