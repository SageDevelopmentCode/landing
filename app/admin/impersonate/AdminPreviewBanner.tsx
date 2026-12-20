import { ChevronLeft, Eye } from "lucide-react";
import Link from "next/link";
import GardenIsland from "@/app/_garden/GardenIsland";

export default function AdminPreviewBanner({
  parentName,
  parentEmail,
}: {
  parentName: string | null;
  parentEmail: string;
}) {
  return (
    <GardenIsland className="sticky top-0 z-50">
      <div
        role="status"
        className="flex min-h-12 items-center justify-between gap-3 bg-[var(--sf-ink)] px-4 py-2 text-sm font-bold text-[var(--sf-mint)] sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex min-w-0 flex-col leading-snug sm:block sm:truncate">
            <span>
              Admin Preview — Read Only<span className="hidden sm:inline"> &nbsp;|&nbsp;</span>{" "}
            </span>
            <span className="truncate font-extrabold text-white">{parentName ?? parentEmail}</span>
          </span>
        </div>
        <Link
          href="/admin/impersonate"
          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-white/10 px-3 text-xs font-extrabold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to list
        </Link>
      </div>
    </GardenIsland>
  );
}
