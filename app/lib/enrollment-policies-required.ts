import "server-only";
import { createAdminClient } from "@/app/lib/supabase-server";
import { newPoliciesRequired } from "@/app/types/enrollment-signatures";

/**
 * Whether reminder emails for this application should list the 2026-2027 policies.
 * False when the family doesn't need them, or when we can't tell, so an existing
 * family is never told to sign them.
 */
export async function applicationNeedsNewPolicies(applicationId: string): Promise<boolean> {
  try {
    const parentApp = createAdminClient().schema("parent_app");
    const { data: app, error } = await parentApp
      .from("applications")
      .select("user_id, student_id")
      .eq("id", applicationId)
      .maybeSingle();
    if (error || !app?.student_id) return false;

    const { data: signatures, error: signaturesError } = await parentApp
      .from("enrollment_signatures")
      .select("contract_id, section_id")
      .eq("parent_id", app.user_id)
      .eq("student_id", app.student_id);
    if (signaturesError) return false;

    return newPoliciesRequired(Object.fromEntries((signatures ?? []).map((s) => [`${s.contract_id}-${s.section_id}`, true])));
  } catch {
    return false;
  }
}
