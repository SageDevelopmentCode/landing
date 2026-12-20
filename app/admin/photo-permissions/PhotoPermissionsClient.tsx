"use client";

import { useState, useMemo } from "react";
import { DataTable, type DataColumn } from "../_garden/table";
import { FilterBar, FilterChips, SearchField, StatTiles } from "../_garden/filters";
import { PHOTO_CONSENT_TINT, StatusPill, tintFor } from "../_garden/status";
import { PersonAvatar } from "../_garden/avatar";
import { EmptyState } from "@/app/parent/_garden/states";
import type { PhotoConsentRow } from "./page";

type FilterKey = "ALL" | "FULL" | "LIMITED" | "NO" | "PENDING";

const CONSENT_LABELS: Record<string, string> = {
  FULL: "Full",
  LIMITED: "Limited",
  NO: "No Consent",
  PENDING: "Not Submitted",
};

function ConsentBadge({ level }: { level: string | null }) {
  const key = level && CONSENT_LABELS[level] ? level : "PENDING";
  return (
    <StatusPill tint={tintFor(PHOTO_CONSENT_TINT, key, "lav")} size="xs" className="whitespace-nowrap">
      {CONSENT_LABELS[key]}
    </StatusPill>
  );
}

const FILTER_TABS: { key: FilterKey; label: string }[] = [
  { key: "ALL",     label: "All" },
  { key: "FULL",    label: "Full" },
  { key: "LIMITED", label: "Limited" },
  { key: "NO",      label: "No Consent" },
  { key: "PENDING", label: "Not Submitted" },
];

function formatSubmitted(iso: string | null) {
  return iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
}

const COLUMNS: DataColumn<PhotoConsentRow>[] = [
  {
    key: "student",
    label: "Student",
    width: "28%",
    render: (row) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <PersonAvatar id={row.student_id} name={row.student_name} />
        <span className="truncate font-extrabold">{row.student_name}</span>
      </span>
    ),
  },
  {
    key: "parent",
    label: "Parent",
    render: (row) => (
      <span className="block min-w-0">
        <span className="block truncate font-semibold">{row.parent_name ?? "—"}</span>
        {row.parent_email && (
          <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{row.parent_email}</span>
        )}
      </span>
    ),
  },
  { key: "consent", label: "Consent Level", width: "18%", render: (row) => <ConsentBadge level={row.consent_level} /> },
  {
    key: "submitted",
    label: "Submitted",
    width: "16%",
    render: (row) => <span className="text-[13px] font-semibold text-[var(--sf-soft)]">{formatSubmitted(row.created_at)}</span>,
  },
];

function ConsentCard({ row }: { row: PhotoConsentRow }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <PersonAvatar id={row.student_id} name={row.student_name} size="md" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-extrabold">{row.student_name}</span>
        <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">
          {row.parent_name ?? "—"}
          {row.parent_email ? ` · ${row.parent_email}` : ""}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--sf-soft)]">
          <ConsentBadge level={row.consent_level} />
          {row.created_at ? <span>{formatSubmitted(row.created_at)}</span> : null}
        </span>
      </span>
    </span>
  );
}

export function PhotoPermissionsClient({
  rows,
  fullCount,
  limitedCount,
  noCount,
  pendingCount,
}: {
  rows: PhotoConsentRow[];
  fullCount: number;
  limitedCount: number;
  noCount: number;
  pendingCount: number;
}) {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterKey>("ALL");

  const totalCount = rows.length;

  const COUNTS: Record<FilterKey, number> = {
    ALL:     totalCount,
    FULL:    fullCount,
    LIMITED: limitedCount,
    NO:      noCount,
    PENDING: pendingCount,
  };

  const sorted = useMemo(
    () =>
      [...rows].sort((a, b) => {
        const aPending = a.consent_level === null ? 0 : 1;
        const bPending = b.consent_level === null ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
        return a.student_name.localeCompare(b.student_name);
      }),
    [rows]
  );

  const filtered = useMemo(() => {
    let result = sorted;

    if (activeFilter !== "ALL") {
      result = result.filter((r) =>
        activeFilter === "PENDING" ? r.consent_level === null : r.consent_level === activeFilter
      );
    }

    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (r) =>
          r.student_name.toLowerCase().includes(q) ||
          (r.parent_name ?? "").toLowerCase().includes(q) ||
          (r.parent_email ?? "").toLowerCase().includes(q)
      );
    }

    return result;
  }, [sorted, activeFilter, search]);

  const toggleFilter = (key: Exclude<FilterKey, "ALL">) => setActiveFilter((f) => (f === key ? "ALL" : key));

  return (
    <div className="flex flex-col gap-5">
      {/* Stat cards — clickable filters */}
      <StatTiles
        label="Filter by consent"
        active={activeFilter === "ALL" ? null : activeFilter}
        onSelect={toggleFilter}
        tiles={[
          { value: "FULL", label: "Full Consent", count: fullCount, tint: "mint" },
          { value: "LIMITED", label: "Limited Consent", count: limitedCount, tint: "butter" },
          { value: "NO", label: "No Consent", count: noCount, tint: "coral" },
          { value: "PENDING", label: "Not Submitted", count: pendingCount, tint: "lav" },
        ]}
      />

      <FilterBar
        search={
          <SearchField value={search} onChange={setSearch} placeholder="Search student or parent..." label="Search students" />
        }
        activeCount={activeFilter === "ALL" ? 0 : 1}
        resultCount={filtered.length}
        resultNoun={filtered.length === 1 ? "student" : "students"}
        onClear={() => setActiveFilter("ALL")}
      >
        <FilterChips
          label="Consent"
          options={FILTER_TABS.map((tab) => ({
            value: tab.key,
            label: tab.label,
            count: COUNTS[tab.key],
            tint: tab.key === "ALL" ? undefined : tintFor(PHOTO_CONSENT_TINT, tab.key, "lav"),
          }))}
          isActive={(v) => activeFilter === v}
          onToggle={(v) => setActiveFilter(v)}
        />
      </FilterBar>

      {filtered.length === 0 ? (
        <EmptyState emoji="📷" title="No results" />
      ) : (
        <DataTable
          caption="Photo release consent by student"
          columns={COLUMNS}
          rows={filtered}
          rowKey={(row) => row.student_id}
          rowLabel={(row) => row.student_name}
          renderCard={(row) => <ConsentCard row={row} />}
        />
      )}
    </div>
  );
}
