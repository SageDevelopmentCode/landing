"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { AlertTriangle, Copy, MapPin } from "lucide-react";
import { CheckIcon } from "@/app/parent/_garden/ui";
import { useCopy } from "@/app/parent/_garden/copy";
import { PersonAvatar } from "../_garden/avatar";
import type { MappedFamilyPin, SchoolLocation, UnmappedFamily } from "./types";

const FamilyMapView = dynamic(
  () => import("./FamilyMapView").then((mod) => mod.FamilyMapView),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[var(--sf-cream)] text-sm font-bold text-[var(--sf-soft)]">
        <span className="animate-pulse">Loading map…</span>
      </div>
    ),
  },
);

type FamilyMapClientProps = {
  usesTrafficDriveTimes: boolean;
  currentCampus: SchoolLocation;
  newCampus: SchoolLocation;
  mappedFamilies: MappedFamilyPin[];
  unmappedFamilies: UnmappedFamily[];
  totalFamilies: number;
};

function formatDriveMinutes(minutes: number): string {
  return `${minutes} min`;
}

/** Same colours as the Leaflet markers in FamilyMapView, so the legend matches the pins. */
const PIN_COLORS = { current: "#F59E0B", future: "#10B981", family: "#3B82F6" };

function CopyAddressButton({
  address,
  copyKey,
  copied,
  onCopy,
  familyName,
}: {
  address: string;
  copyKey: string;
  copied: boolean;
  onCopy: (key: string, address: string) => void;
  familyName: string;
}) {
  if (!address.trim()) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => onCopy(copyKey, address)}
      title="Copy address"
      aria-label={`Copy address · ${familyName}`}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
        copied ? "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]" : "text-[var(--sf-soft)]"
      }`}
    >
      {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
    </button>
  );
}

export function FamilyMapClient({
  usesTrafficDriveTimes,
  currentCampus,
  newCampus,
  mappedFamilies,
  unmappedFamilies,
  totalFamilies,
}: FamilyMapClientProps) {
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
  const { copy, copiedKey } = useCopy();
  const mapRef = useRef<HTMLElement>(null);

  const copyAddress = (key: string, address: string) => {
    void copy(key, address, { title: "Address copied", message: address });
  };

  const selectFromList = (parentId: string) => {
    setSelectedParentId(parentId);
    // Below lg the map sits above the list: bring it back into view so the fly-to is visible.
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      mapRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:h-[calc(100dvh-15rem)] lg:min-h-[560px] lg:grid-cols-[minmax(300px,360px)_1fr]">
      <aside
        aria-label="Families"
        className="order-last flex min-w-0 flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_20px_50px_-30px_rgba(43,42,38,0.5)] ring-1 ring-[var(--sf-ink)]/[0.06] lg:order-first lg:min-h-0"
      >
        <p className="border-b border-[var(--sf-ink)]/[0.06] bg-[var(--sf-cream)] px-5 py-3 text-sm font-extrabold text-[var(--sf-soft)]">
          {totalFamilies} families · {mappedFamilies.length} mapped ·{" "}
          {unmappedFamilies.length} unmapped
        </p>

        <ul className="min-h-0 lg:flex-1 lg:overflow-y-auto">
          {mappedFamilies.map((family) => {
            const isSelected = family.parentId === selectedParentId;
            const name = family.parentName ?? "Family";

            return (
              <li
                key={family.parentId}
                className={`relative border-b border-[var(--sf-ink)]/[0.06] transition-colors last:border-b-0 ${
                  isSelected ? "bg-[var(--sf-mint)]/45" : "hover:bg-[var(--sf-cream)]"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => selectFromList(family.parentId)}
                  className="flex w-full items-start gap-3 px-5 py-3.5 pb-11 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                >
                  <PersonAvatar id={family.parentId} name={family.parentName} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-extrabold text-[var(--sf-ink)]">{name}</span>
                    <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">
                      {family.students.map((student) => student.name).join(", ")}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xs font-extrabold text-[var(--sf-sage-deep)]">
                    {formatDriveMinutes(family.driveMinutesToNewCampus)}
                    {family.driveTimeQuality === "estimated" && (
                      <span className="block text-[10px] text-[#7a5b00]">est.</span>
                    )}
                    {usesTrafficDriveTimes && family.driveTimeQuality === "osrm" && (
                      <span className="block text-[10px] text-[var(--sf-soft)]">no traffic</span>
                    )}
                    {family.geocodeQuality === "approximate" && (
                      <span className="block text-[10px] text-[#7a5b00]">approx.</span>
                    )}
                    <span className="mt-0.5 block text-[10px] font-bold text-[var(--sf-soft)]">
                      {formatDriveMinutes(family.driveMinutesToCurrentCampus)} Gattis
                    </span>
                  </span>
                </button>
                <div className="absolute bottom-2 left-[3.75rem] right-3 flex min-w-0 items-center gap-1">
                  <p className="min-w-0 flex-1 truncate text-xs font-semibold text-[var(--sf-soft)]">
                    {family.formattedAddress}
                  </p>
                  <CopyAddressButton
                    address={family.formattedAddress}
                    copyKey={family.parentId}
                    copied={copiedKey === family.parentId}
                    onCopy={copyAddress}
                    familyName={name}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        {unmappedFamilies.length > 0 && (
          <div className="border-t border-[var(--sf-ink)]/10 bg-[var(--sf-butter)]/25">
            <div className="px-5 py-3">
              <p className="flex items-center gap-2 text-sm font-extrabold text-[#7a5b00]">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                Unmapped ({unmappedFamilies.length})
              </p>
              <p className="mt-1 text-xs font-semibold text-[var(--sf-soft)]">
                Fix the address in Applications, or run the SQL in{" "}
                <code className="break-all rounded bg-white/70 px-1 text-[11px]">scripts/family-map-address-fixes.sql</code>
              </p>
            </div>
            <ul className="lg:max-h-48 lg:overflow-y-auto">
              {unmappedFamilies.map((family) => {
                const name = family.parentName ?? "Family";
                const key = `unmapped-${family.parentId}`;
                return (
                  <li key={family.parentId} className="border-t border-[var(--sf-ink)]/[0.06] px-5 py-3 text-sm">
                    <p className="font-extrabold text-[var(--sf-ink)]">{name}</p>
                    <p className="font-semibold text-[var(--sf-soft)]">{family.students.join(", ")}</p>
                    <div className="mt-0.5 flex min-w-0 items-center gap-1">
                      <p className="min-w-0 flex-1 text-xs font-semibold text-[var(--sf-soft)]">
                        {family.formattedAddress || "—"}
                      </p>
                      <CopyAddressButton
                        address={family.formattedAddress}
                        copyKey={key}
                        copied={copiedKey === key}
                        onCopy={copyAddress}
                        familyName={name}
                      />
                    </div>
                    <p className="mt-0.5 text-xs font-extrabold text-[#7a5b00]">{family.reason}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </aside>

      <section
        ref={mapRef}
        aria-label="Map of families"
        className="relative isolate h-[58vh] min-h-[340px] scroll-mt-4 overflow-hidden rounded-[28px] bg-[var(--sf-cream)] shadow-[0_20px_50px_-30px_rgba(43,42,38,0.5)] ring-1 ring-[var(--sf-ink)]/[0.06] lg:h-auto lg:min-h-0"
      >
        <div className="absolute left-14 right-3 top-3 z-[1000] flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-white/95 px-3 py-2 text-xs font-bold text-[var(--sf-soft)] shadow-[0_3px_0_0_rgba(43,42,38,0.08)] ring-1 ring-[var(--sf-ink)]/[0.08] sm:left-auto sm:max-w-[calc(100%-4.5rem)]">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" style={{ color: PIN_COLORS.current }} aria-hidden="true" />
            Current (Gattis)
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" style={{ color: PIN_COLORS.future }} aria-hidden="true" />
            Future (Hutto)
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" style={{ color: PIN_COLORS.family }} aria-hidden="true" />
            Families ·{" "}
            {usesTrafficDriveTimes
              ? "weekday 7:45 AM drive (traffic)"
              : "drive time (OSRM, no traffic)"}
          </span>
        </div>

        <FamilyMapView
          usesTrafficDriveTimes={usesTrafficDriveTimes}
          currentCampus={currentCampus}
          newCampus={newCampus}
          mappedFamilies={mappedFamilies}
          selectedParentId={selectedParentId}
          onSelectFamily={setSelectedParentId}
        />
      </section>
    </div>
  );
}
