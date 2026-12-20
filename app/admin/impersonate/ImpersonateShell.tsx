"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { DollarSign, Users } from "lucide-react";
import GardenIsland from "@/app/_garden/GardenIsland";
import { PersonAvatar } from "../_garden/avatar";
import { SearchField } from "../_garden/filters";
import {
  APPLICATION_STATUS_TINT,
  PROGRAM_TINT,
  StatusPill,
  tintFor,
} from "../_garden/status";

type StudentEntry = { id: string; name: string; profileImageUrl: string | null; program: string | null };

const PROGRAM_LABEL: Record<string, string> = {
  summer_26: "Summer '26",
  school_year_26_27: "SY 26–27",
  both: "Summer & SY",
  homeschool_drop_in: "Drop-In",
};

type ParentRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  status: string | null;
  lastSignIn: string | null;
  hasPaid: boolean;
  children: StudentEntry[];
  isSharedAccess: boolean;
  ownerName: string | null;
};

function formatRelative(iso: string | null): string {
  if (!iso) return "Never signed in";
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

const STATUS_LABEL: Record<string, string> = {
  enrolled: "Enrolled",
  enrolling: "Enrolling",
  in_review: "In Review",
  in_progress: "In Progress",
  denied: "Denied",
};

export default function ImpersonateShell({
  parents,
  children,
}: {
  parents: ParentRow[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState("");

  const segments = pathname?.split("/") ?? [];
  const selectedId = segments.length >= 4 ? segments[3] : null;

  const filtered = parents.filter((p) => {
    const q = search.toLowerCase();
    return (
      p.full_name?.toLowerCase().includes(q) ||
      p.email?.toLowerCase().includes(q) ||
      p.children.some((c) => c.name.toLowerCase().includes(q))
    );
  });

  function groupPriority(p: ParentRow): number {
    if (p.hasPaid && p.status === "enrolled") return 0;
    if (p.status === "enrolled") return 1;
    if (p.status === "enrolling") return 2;
    if (p.status === "in_progress") return 3;
    return 4;
  }

  const sorted = [...filtered].sort((a, b) => {
    const diff = groupPriority(a) - groupPriority(b);
    if (diff !== 0) return diff;
    return (a.full_name ?? "").localeCompare(b.full_name ?? "");
  });

  // Below lg the list and the preview take turns: a picked parent gets the whole width.
  const previewing = !!selectedId;

  return (
    <div className="-mx-4 flex h-full overflow-hidden sm:-mx-6 lg:-mx-8">
      {/* Left panel */}
      <GardenIsland
        className={`h-full min-h-0 shrink-0 flex-col overflow-hidden bg-[var(--sf-cream)] text-[var(--sf-ink)] lg:flex lg:w-[300px] lg:border-r lg:border-[var(--sf-ink)]/[0.08] ${
          previewing ? "hidden" : "flex w-full"
        }`}
      >
        <div className="shrink-0 px-4 pb-3 pt-5">
          <h1 className="sf-display mb-3 flex items-baseline gap-2 text-[1.6rem] leading-none">
            Parents
            <span className="text-sm font-extrabold tabular-nums text-[var(--sf-soft)]">{sorted.length}</span>
          </h1>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search by name or email..."
            label="Search parents"
          />
        </div>

        <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-3 pb-6" aria-label="Parents">
          {sorted.map((parent) => {
            const isActive = parent.id === selectedId;
            return (
              <li key={parent.id}>
                <button
                  type="button"
                  onClick={() => router.push(`/admin/impersonate/${parent.id}`)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex w-full cursor-pointer flex-col gap-2 rounded-[18px] px-3.5 py-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${
                    isActive
                      ? "bg-white shadow-[0_2px_0_rgba(43,42,38,0.06)] ring-2 ring-[var(--sf-sage-deep)]"
                      : "bg-white/60 ring-1 ring-[var(--sf-ink)]/[0.06] hover:bg-white"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    {parent.hasPaid && (
                      <DollarSign className="h-3.5 w-3.5 shrink-0 text-[var(--sf-sage-deep)]" aria-label="Paid" />
                    )}
                    {parent.isSharedAccess && (
                      <Users className="h-3.5 w-3.5 shrink-0 text-[#2f6f9f]" aria-label="Shared access" />
                    )}
                    <span className={`truncate text-[15px] font-extrabold ${isActive ? "text-[var(--sf-sage-deep)]" : ""}`}>
                      {parent.full_name ?? "—"}
                    </span>
                  </span>

                  {parent.children.length > 0 && (
                    <span className="flex flex-col gap-1.5 pl-0.5">
                      {parent.children.map((child) => (
                        <span key={child.id} className="flex min-w-0 items-center gap-2">
                          <PersonAvatar id={child.id} name={child.name} src={child.profileImageUrl} size="sm" />
                          <span className="min-w-0 truncate text-[13px] font-semibold text-[var(--sf-soft)]">
                            {child.name}
                          </span>
                          {child.program && PROGRAM_LABEL[child.program] && (
                            <StatusPill tint={tintFor(PROGRAM_TINT, child.program)} size="xs">
                              {PROGRAM_LABEL[child.program]}
                            </StatusPill>
                          )}
                        </span>
                      ))}
                    </span>
                  )}

                  <span className="flex flex-wrap items-center gap-2">
                    {parent.status && STATUS_LABEL[parent.status] && (
                      <StatusPill
                        tint={tintFor(APPLICATION_STATUS_TINT, parent.status, parent.status === "denied" ? "coral" : "sky")}
                        size="xs"
                      >
                        {STATUS_LABEL[parent.status]}
                      </StatusPill>
                    )}
                    <span className="text-xs font-semibold text-[var(--sf-soft)]">
                      {formatRelative(parent.lastSignIn)}
                    </span>
                  </span>

                  {parent.isSharedAccess && parent.ownerName && (
                    <span className="text-xs font-semibold text-[var(--sf-soft)]">Shared · {parent.ownerName}</span>
                  )}
                </button>
              </li>
            );
          })}
          {sorted.length === 0 && (
            <li className="px-4 py-8 text-center text-sm font-semibold text-[var(--sf-soft)]">No parents found</li>
          )}
        </ul>
      </GardenIsland>

      {/* Right panel */}
      <div className={`h-full min-w-0 flex-1 overflow-auto ${previewing ? "block" : "hidden lg:block"}`}>{children}</div>
    </div>
  );
}
