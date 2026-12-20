import { createAdminClient } from "@/app/lib/supabase-server";
import { AdminPage, AdminPageHeader } from "../_garden/AdminPage";
import { EmptyState } from "@/app/parent/_garden/states";
import { CommitmentTiles, CommitmentsTable } from "./CommitmentsTable";
import type { Commitment } from "./commitments";

export default async function SchoolYearCommitmentsPage() {
  const supabase = createAdminClient();

  const { data: commitments, error } = await supabase
    .schema("marketing")
    .from("school_year_2026_commitments")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <AdminPage>
        <AdminPageHeader title="School Year 2026–2027 Commitments" />
        <p role="alert" className="rounded-[20px] bg-[var(--sf-coral)]/20 px-4 py-3 text-sm font-bold text-[var(--sf-coral-deep)]">
          Failed to load commitments: {error.message}
        </p>
      </AdminPage>
    );
  }

  const rows = (commitments ?? []) as Commitment[];

  const counts = {
    yes: rows.filter((r) => r.intent === "yes").length,
    maybe: rows.filter((r) => r.intent === "maybe").length,
    no: rows.filter((r) => r.intent === "no").length,
  };

  return (
    <AdminPage width="wide">
      <div className="flex flex-col gap-6">
        <AdminPageHeader
          title="School Year 2026–2027 Commitments"
          subtitle={`${rows.length} total response${rows.length !== 1 ? "s" : ""}`}
        />

        {/* Summary badges */}
        <CommitmentTiles counts={counts} />

        {rows.length === 0 ? <EmptyState emoji="📝" title="No submissions yet." /> : <CommitmentsTable rows={rows} />}
      </div>
    </AdminPage>
  );
}
