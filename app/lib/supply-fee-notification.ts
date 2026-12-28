import type { createAdminClient } from "@/app/lib/supabase-server";
import {
  buildSupplyFeeBundle,
  parseCsvStrings,
  type SupplyFeeBundle,
} from "@/app/lib/supply-fee-breakdown";

/** Every child's name and what was bundled, for the supply fee email and Discord alert. */
export async function loadSupplyFeeSummary(
  supabase: ReturnType<typeof createAdminClient>,
  meta: Record<string, string | undefined>,
  primary: { id?: string | null; name: string },
): Promise<{ childNames: string; bundle: SupplyFeeBundle | null }> {
  const siblingIds = parseCsvStrings(meta.sibling_supply_student_ids);
  const nameById = new Map<string, string>();
  if (siblingIds.length > 0) {
    // Rows come back in any order, so match names to amounts by id.
    const { data } = await supabase
      .schema("admin")
      .from("students")
      .select("id, child_legal_name")
      .in("id", siblingIds);
    for (const s of data ?? []) nameById.set(s.id, s.child_legal_name ?? "N/A");
  }
  const students = [
    { id: primary.id ?? "", name: primary.name, isPrimary: true },
    ...siblingIds.map((id) => ({ id, name: nameById.get(id) ?? "N/A", isPrimary: false })),
  ];
  return {
    childNames: students.map((s) => s.name).join(", "),
    bundle: buildSupplyFeeBundle(meta, students),
  };
}
