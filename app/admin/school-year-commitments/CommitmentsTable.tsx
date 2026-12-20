"use client";

import { DataTable, type DataColumn } from "../_garden/table";
import { StatusPill, COMMITMENT_INTENT_TINT, tintFor } from "../_garden/status";
import { StatTiles } from "../_garden/filters";
import { INTENT_LABELS, PROGRAM_LABELS, type Commitment } from "./commitments";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/Chicago",
  });
}

const Dash = () => <span className="text-[var(--sf-soft)]/70">—</span>;

function IntentPill({ intent }: { intent: string }) {
  return (
    <StatusPill tint={tintFor(COMMITMENT_INTENT_TINT, intent, "sky")} size="xs" className="whitespace-nowrap">
      {INTENT_LABELS[intent] ?? intent}
    </StatusPill>
  );
}

function Contact({ row, wrap = false }: { row: Commitment; wrap?: boolean }) {
  if (row.contact_method === "email") {
    return row.email ? (
      <a
        data-row-stop
        href={`mailto:${row.email}`}
        title={row.email}
        className={`relative z-[1] font-bold text-[var(--sf-sage-deep)] underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-mint)] rounded ${wrap ? "break-all" : "block truncate"}`}
      >
        {row.email}
      </a>
    ) : (
      <Dash />
    );
  }
  return row.phone ? <span>{row.phone}</span> : <Dash />;
}

const programLabel = (row: Commitment) => (row.program_type ? PROGRAM_LABELS[row.program_type] ?? row.program_type : null);

const columns: DataColumn<Commitment>[] = [
  {
    key: "submitted",
    label: "Submitted",
    width: "15%",
    render: (row) => <span className="whitespace-nowrap text-[13px] font-semibold text-[var(--sf-soft)]">{formatDate(row.created_at)}</span>,
  },
  { key: "name", label: "Name", width: "11%", render: (row) => (row.first_name ? <span className="font-bold">{row.first_name}</span> : <Dash />) },
  { key: "contact", label: "Contact", width: "19%", render: (row) => <span className="block min-w-0 text-[13px] text-[var(--sf-soft)]"><Contact row={row} /></span> },
  { key: "intent", label: "Intent", width: "13%", render: (row) => <IntentPill intent={row.intent} /> },
  {
    key: "children",
    label: "Children",
    width: "15%",
    render: (row) => (row.children.length > 0 ? <span className="text-[13px] text-[var(--sf-soft)]">{row.children.join(", ")}</span> : <Dash />),
  },
  {
    key: "program",
    label: "Program",
    width: "13%",
    render: (row) => (programLabel(row) ? <span className="whitespace-nowrap text-[13px] text-[var(--sf-soft)]">{programLabel(row)}</span> : <Dash />),
  },
  {
    key: "notes",
    label: "Notes",
    render: (row) =>
      row.notes ? (
        <span title={row.notes} className="block truncate text-[13px] text-[var(--sf-soft)]">
          {row.notes}
        </span>
      ) : (
        <Dash />
      ),
  },
];

/** The commitments list: a table on desktop, cards on phones. Read-only. */
export function CommitmentsTable({ rows }: { rows: Commitment[] }) {
  return (
    <DataTable
      caption="School year 2026–2027 commitments"
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      rowLabel={(row) => row.first_name ?? row.email ?? row.phone ?? "Commitment"}
      cardsBelow="lg"
      renderCard={(row) => (
        <span className="flex min-w-0 flex-col gap-1.5">
          <span className="flex min-w-0 items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold">{row.first_name || "—"}</span>
              <span className="block text-sm font-semibold text-[var(--sf-soft)]">
                <Contact row={row} wrap />
              </span>
            </span>
            <IntentPill intent={row.intent} />
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
            {programLabel(row) && <span>{programLabel(row)}</span>}
            {programLabel(row) && <span aria-hidden="true">·</span>}
            <span>{formatDate(row.created_at)}</span>
          </span>
          {row.children.length > 0 && (
            <span className="text-sm">
              <span className="font-bold text-[var(--sf-soft)]">Children: </span>
              {row.children.join(", ")}
            </span>
          )}
          {row.notes && <span className="line-clamp-3 text-sm text-[var(--sf-soft)]">{row.notes}</span>}
        </span>
      )}
    />
  );
}

/** The three intent tiles. Client-side because the tint map lives in a client module. */
export function CommitmentTiles({ counts }: { counts: Record<"yes" | "maybe" | "no", number> }) {
  return (
    <StatTiles
      label="Responses by intent"
      tiles={(["yes", "maybe", "no"] as const).map((k) => ({
        value: k,
        label: INTENT_LABELS[k],
        count: counts[k],
        tint: COMMITMENT_INTENT_TINT[k],
      }))}
    />
  );
}
