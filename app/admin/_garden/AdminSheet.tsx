"use client";

import { useState, type ComponentProps, type ReactNode, type RefObject } from "react";
import GardenSheet, { GardenDialog } from "@/app/parent/_garden/sheet";
import ConfirmDialog from "@/app/parent/_garden/ConfirmDialog";
import { Segmented } from "@/app/parent/_garden/tabs";
import { useMediaQuery } from "@/app/_garden/motion";
import { GardenLayer } from "./GardenScope";

export type AdminSheetAside = {
  /** Tab / column name, e.g. "Call notes". */
  label: string;
  /** Small emoji or icon shown before the label. */
  icon?: ReactNode;
  content: ReactNode;
  /** Coral dot on the phone tab (e.g. unsaved notes). */
  attention?: boolean;
  attentionLabel?: string;
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  /** Emoji shown in the header bubble. */
  icon?: ReactNode;
  /** Hand note under the title. */
  note?: ReactNode;
  toolbar?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  size?: "default" | "wide";
  bodyRef?: RefObject<HTMLDivElement | null>;
  /**
   * A companion panel (call notes, admin notes). At ≥lg it sits beside the record in a 1040px sheet
   * and can be hidden; below lg it becomes a "Details / <label>" switch in the toolbar.
   * Both stay mounted, so editors and fetches keep their state when switching.
   */
  aside?: AdminSheetAside;
  /** Label of the main tab when `aside` is set on phones. */
  mainLabel?: string;
};

/**
 * The admin drawer: `GardenSheet` with the old `DetailSidebar` call shape (`isOpen`, `onClose`, `title`, `footer`).
 * Right drawer at ≥sm, bottom sheet on phones. Works on legacy pages too (self-scoped, see GardenScope).
 */
export default function AdminSheet({ isOpen, aside, mainLabel = "Details", size, toolbar, children, ...rest }: Props) {
  const lg = useMediaQuery("(min-width: 1024px)");
  const [asideOpen, setAsideOpen] = useState(true);
  const [tab, setTab] = useState<"main" | "aside">("main");

  const split = !!aside && lg && asideOpen;
  const showMain = split || !aside || lg || tab === "main";
  const showAside = !!aside && (split || (!lg && tab === "aside"));

  let switcher: ReactNode = null;
  if (aside && !lg) {
    switcher = (
      <Segmented
        label="Sheet view"
        fullWidth
        value={tab}
        onChange={setTab}
        options={[
          { value: "main", label: mainLabel },
          {
            value: "aside",
            label: (
              <>
                {aside.icon ? <span aria-hidden="true">{aside.icon} </span> : null}
                {aside.label}
              </>
            ),
            dot: aside.attention,
            dotLabel: aside.attentionLabel,
          },
        ]}
      />
    );
  } else if (aside && lg && !asideOpen) {
    switcher = (
      <button
        type="button"
        onClick={() => setAsideOpen(true)}
        className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-extrabold text-[var(--sf-ink)] ring-1 ring-[var(--sf-ink)]/10 transition hover:bg-[var(--sf-butter)]/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
      >
        {aside.icon ? <span aria-hidden="true">{aside.icon}</span> : null}
        Show {aside.label.toLowerCase()}
        {aside.attention ? <span className="h-2 w-2 rounded-full bg-[var(--sf-coral-deep)]" aria-hidden="true" /> : null}
      </button>
    );
  }

  const fullToolbar =
    toolbar || switcher ? (
      <div className="flex flex-col gap-3">
        {toolbar}
        {switcher}
      </div>
    ) : undefined;

  return (
    <GardenLayer>
      <GardenSheet open={isOpen} size={split ? "split" : size} toolbar={fullToolbar} {...rest}>
        <div className={split ? "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6" : undefined}>
          <div className="min-w-0" hidden={!showMain}>
            {children}
          </div>
          {aside ? (
            <section aria-label={aside.label} className="min-w-0 lg:sticky lg:top-0 lg:self-start" hidden={!showAside}>
              {split ? (
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-base font-extrabold">
                    {aside.icon ? <span aria-hidden="true">{aside.icon}</span> : null}
                    {aside.label}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setAsideOpen(false)}
                    className="min-h-10 rounded-full px-3 text-sm font-extrabold text-[var(--sf-soft)] transition hover:bg-[var(--sf-ink)]/[0.05] hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                  >
                    Hide
                    <span className="sr-only"> {aside.label}</span>
                  </button>
                </div>
              ) : null}
              {aside.content}
            </section>
          ) : null}
        </div>
      </GardenSheet>
    </GardenLayer>
  );
}

/** `ConfirmDialog` that also works on legacy pages (self-scoped). */
export function AdminConfirm(props: ComponentProps<typeof ConfirmDialog>) {
  return (
    <GardenLayer>
      <ConfirmDialog {...props} />
    </GardenLayer>
  );
}

/** `GardenDialog` that also works on legacy pages (self-scoped). */
export function AdminDialog(props: ComponentProps<typeof GardenDialog>) {
  return (
    <GardenLayer>
      <GardenDialog {...props} />
    </GardenLayer>
  );
}
