"use client";

import { useId, type ReactNode } from "react";
import { RadioCardGroup, inputCls } from "@/app/parent/_garden/fields";
import { Spinner, btnSheetPrimary, cardBase } from "@/app/parent/_garden/ui";

/** Garden form pieces for the application steps (built on the portal form kit). */

export { inputCls };

/** A white card that groups related questions, with its own h2. */
export function FormCard({ title, note, children }: { title?: ReactNode; note?: ReactNode; children: ReactNode }) {
  return (
    <section className={`${cardBase} p-5 sm:p-7`}>
      {title ? <h2 className="text-lg font-extrabold leading-tight text-[var(--sf-ink)]">{title}</h2> : null}
      {note ? <p className="sf-hand mt-0.5 text-lg text-[var(--sf-sage-deep)]">{note}</p> : null}
      <div className={`flex flex-col gap-6 ${title || note ? "mt-5" : ""}`}>{children}</div>
    </section>
  );
}

/** Single-choice question as Garden radio cards (native radios, so arrow keys and screen readers work). */
export function ChoiceGroup<T extends string>({
  legend,
  options,
  value,
  onChange,
  columns,
}: {
  legend: ReactNode;
  options: { value: T; label: ReactNode }[];
  value: T | "";
  onChange: (v: T) => void;
  columns?: 1 | 2 | 3;
}) {
  return (
    <RadioCardGroup<T>
      legend={legend}
      options={options.map((o) => ({ value: o.value, title: o.label }))}
      value={value}
      onChange={(v) => {
        if (v !== null) onChange(v);
      }}
      columns={columns ?? (options.length <= 3 && options.every((o) => typeof o.label === "string" && o.label.length < 12) ? (options.length as 2 | 3) : 1)}
    />
  );
}

/** Soft helper line under a question. */
export function Hint({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-2 text-[13px] font-semibold leading-relaxed text-[var(--sf-soft)]">
      {children}
    </p>
  );
}

/** A follow-up textarea that appears under a choice ("Please describe…"), with its own visible label. */
export function FollowUp({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  const id = useId();
  return (
    <div className="mt-4">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={`${inputCls} resize-y leading-relaxed`}
      />
    </div>
  );
}

/** Small "(optional)" / "(if different)" note after a label. */
export function LabelNote({ children }: { children: ReactNode }) {
  return <span className="font-bold text-[var(--sf-soft)]/80"> {children}</span>;
}

/** Label for a custom control, tied to it with `htmlFor`. */
export function Label({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
      {children}
    </label>
  );
}

/** The step's primary button, with the save error above it and an optional note below. */
export function SaveBar({
  pending,
  disabled,
  error,
  label = "Save & Continue",
  pendingLabel = "Saving...",
  note,
  missing,
}: {
  pending: boolean;
  disabled: boolean;
  error: string | null;
  label?: string;
  pendingLabel?: string;
  note?: ReactNode;
  /** Plain-word names of the answers still needed, so a disabled button says what's left. */
  missing?: string[];
}) {
  const noteId = useId();
  const missingText =
    missing && missing.length > 0
      ? `Still needed: ${missing.slice(0, 3).join(", ")}${missing.length > 3 ? `, and ${missing.length - 3} more` : ""}`
      : "Finish the questions above to continue.";
  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <p role="alert" className="rounded-[16px] bg-[var(--sf-coral)]/20 px-4 py-3 text-sm font-bold leading-relaxed text-[var(--sf-coral-deep)]">
          {error}
        </p>
      ) : null}
      {note ? (
        <p id={noteId} className="text-center text-[13px] font-semibold leading-relaxed text-[var(--sf-soft)]">
          {note}
        </p>
      ) : null}
      <button type="submit" disabled={pending || disabled} aria-describedby={note ? noteId : undefined} className={btnSheetPrimary}>
        {pending ? (
          <>
            <Spinner /> {pendingLabel}
          </>
        ) : (
          <>
            {label} <span aria-hidden="true">→</span>
          </>
        )}
      </button>
      {disabled && !pending ? (
        <p aria-live="polite" className="text-center text-xs font-bold text-[var(--sf-soft)]/80">
          {missingText}
        </p>
      ) : null}
    </div>
  );
}
