"use client";

import { useRef, useState, type ReactNode } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { GardenDialog, useSheetPortal } from "@/app/parent/_garden/sheet";
import { CheckIcon } from "@/app/parent/_garden/ui";
import { TINT_DOT, type Tint } from "./status";

export type ChoiceOption<V extends string> = { value: V; label: string; tint?: Tint };

const isDesktop = () => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;

/**
 * Inline single-choice picker (status, program…). Desktop: a dropdown anchored to the trigger.
 * Phones: a bottom-sheet dialog with big radio rows. The caller owns the save and its feedback.
 *
 * `trigger` is the visible content of the trigger button; `triggerClassName` styles it.
 * Wrap in a `data-row-stop` element when used inside a DataTable row (ChoiceMenu already sets it).
 */
export function ChoiceMenu<V extends string>({
  title,
  label,
  value,
  options,
  onSelect,
  trigger,
  triggerClassName,
  disabled,
}: {
  /** Dialog title on phones, e.g. "Status". */
  title: string;
  /** Accessible name of the trigger, e.g. "Status for Jane Doe: Contacted. Change". */
  label: string;
  value: V;
  options: ChoiceOption<V>[];
  onSelect: (v: V) => void;
  trigger: ReactNode;
  triggerClassName: string;
  disabled?: boolean;
}) {
  const container = useSheetPortal();
  const [mode, setMode] = useState<"menu" | "dialog" | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const choose = (v: V) => {
    setMode(null);
    if (v !== value) onSelect(v);
  };

  return (
    <span data-row-stop className="inline-flex max-w-full" onClick={(e) => e.stopPropagation()}>
      <DropdownMenu.Root
        modal={false}
        open={mode === "menu"}
        onOpenChange={(open) => {
          if (open && isDesktop()) setMode("menu");
          else if (open) {
            // Radix keeps focus off the trigger on pointerdown; focus it so the dialog hands focus back here.
            triggerRef.current?.focus({ preventScroll: true });
            setMode("dialog");
          }
          else setMode((m) => (m === "menu" ? null : m));
        }}
      >
        <DropdownMenu.Trigger asChild disabled={disabled}>
          <button ref={triggerRef} type="button" aria-label={label} className={triggerClassName}>
            {trigger}
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal container={container ?? undefined}>
          <DropdownMenu.Content
            align="start"
            sideOffset={6}
            onKeyDown={(e) => {
              if (e.key === "Escape") e.stopPropagation();
            }}
            className="z-[80] max-h-[min(420px,var(--radix-dropdown-menu-content-available-height))] min-w-[220px] overflow-y-auto rounded-[20px] bg-white p-1.5 shadow-[0_20px_50px_-20px_rgba(43,42,38,0.45)] ring-1 ring-[var(--sf-ink)]/10"
          >
            <DropdownMenu.RadioGroup value={value} onValueChange={(v) => choose(v as V)}>
              {options.map((o) => (
                <DropdownMenu.RadioItem
                  key={o.value}
                  value={o.value}
                  className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[14px] px-3 text-sm font-bold text-[var(--sf-ink)] outline-none data-[highlighted]:bg-[var(--sf-mint)]/60 data-[state=checked]:font-extrabold"
                >
                  {o.tint ? <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${TINT_DOT[o.tint]}`} aria-hidden="true" /> : null}
                  <span className="min-w-0 flex-1">{o.label}</span>
                  <DropdownMenu.ItemIndicator>
                    <CheckIcon className="h-4 w-4 text-[var(--sf-sage-deep)]" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <GardenDialog open={mode === "dialog"} onClose={() => setMode(null)} title={title} layer="top">
        <div role="radiogroup" aria-label={title} className="mt-4 flex flex-col gap-1.5">
          {options.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => choose(o.value)}
                data-autofocus={on ? true : undefined}
                className={`flex min-h-12 items-center gap-3 rounded-[18px] px-4 text-left text-[15px] font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
                  on ? "bg-[var(--sf-mint)] font-extrabold text-[var(--sf-sage-deep)]" : "bg-white ring-1 ring-[var(--sf-ink)]/10 hover:bg-[var(--sf-butter)]/40"
                }`}
              >
                {o.tint ? <span className={`h-3 w-3 shrink-0 rounded-full ${TINT_DOT[o.tint]}`} aria-hidden="true" /> : null}
                <span className="min-w-0 flex-1">{o.label}</span>
                {on ? <CheckIcon className="h-4 w-4" /> : null}
              </button>
            );
          })}
        </div>
      </GardenDialog>
    </span>
  );
}
