"use client";

import { useCallback, type ReactNode, type RefObject } from "react";
import { InfoRow } from "@/app/parent/_garden/fields";
import type { AgreementBlock } from "../communityAgreement2026";
import { Arrow, CheckIcon, StepLabel, btnGhostSm, btnSheetPrimary, cardBase, Spinner } from "@/app/parent/_garden/ui";

/** Numbered block inside an enrollment sheet. `id` lets the footer / jump list scroll to it. */
export function SheetStep({
  n,
  title,
  done,
  id,
  children,
}: {
  n: number;
  title: ReactNode;
  done?: boolean;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-4" aria-label={typeof title === "string" ? title : undefined}>
      <StepLabel n={n} done={done}>
        {title}
      </StepLabel>
      <div className="flex flex-col gap-4 sm:pl-[38px]">{children}</div>
    </section>
  );
}

/** Contract / policy body copy. */
export function LegalText({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3 text-[15px] font-medium leading-relaxed text-[var(--sf-soft)]">{children}</div>;
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((b, i) => (
        <li key={i} className="flex gap-2.5">
          <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--sf-sage)]" aria-hidden="true" />
          <span>{b}</span>
        </li>
      ))}
    </ul>
  );
}

function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="flex list-decimal flex-col gap-2 pl-5 marker:font-extrabold marker:text-[var(--sf-sage-deep)]">
      {items.map((t, i) => (
        <li key={i} className="pl-1">
          {t}
        </li>
      ))}
    </ol>
  );
}

function RowsTable({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="divide-y divide-dashed divide-[var(--sf-ink)]/10 rounded-[18px] bg-white px-4 ring-1 ring-[var(--sf-ink)]/[0.07]">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-1 gap-x-4 gap-y-0.5 py-3 sm:grid-cols-2">
          <dt className="font-extrabold text-[var(--sf-ink)]">{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Everything in a contract section below its title, including nested headings. */
export function AgreementBody({ block, headingLevel = 4 }: { block: AgreementBlock; headingLevel?: 4 | 5 }) {
  const Heading = headingLevel === 4 ? "h4" : "h5";
  return (
    <LegalText>
      {block.paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {block.bullets?.length ? <Bullets items={block.bullets} /> : null}
      {block.numbered?.length ? <NumberedList items={block.numbered} /> : null}
      {block.rows?.length ? <RowsTable rows={block.rows} /> : null}
      {block.afterBullets?.map((p, i) => (
        <p key={`a-${i}`}>{p}</p>
      ))}
      {block.subsections?.map((sub) => (
        <div key={sub.title} className="mt-2 flex flex-col gap-2">
          <Heading className="text-[15px] font-extrabold leading-snug text-[var(--sf-ink)]">{sub.title}</Heading>
          <AgreementBody block={sub} headingLevel={5} />
        </div>
      ))}
    </LegalText>
  );
}

/** A titled part of an agreement that isn't signed on its own. `note` says why. */
export function UnsignedBlock({ block, note, plain }: { block: AgreementBlock; note?: string; plain?: boolean }) {
  return (
    <section aria-label={block.title} className={plain ? "" : `${cardBase} px-5 py-5`}>
      <h3 className="text-base font-extrabold leading-tight text-[var(--sf-ink)]">{block.title}</h3>
      {note ? <p className="mt-1 text-sm font-bold text-[var(--sf-sage-deep)]">{note}</p> : null}
      <div className="mt-3">
        <AgreementBody block={block} />
      </div>
    </section>
  );
}

/** Read-only facts pulled from the application (student, guardians). */
export function FactsCard({ title, rows }: { title?: string; rows: { label: string; value: string | null | undefined }[] }) {
  return (
    <div className={`${cardBase} px-5 py-2`}>
      {title ? <p className="pt-3 text-xs font-extrabold uppercase tracking-wide text-[var(--sf-sage-deep)]">{title}</p> : null}
      <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        {rows.map((r) => (
          <InfoRow key={r.label} label={r.label} value={r.value} />
        ))}
      </dl>
    </div>
  );
}

/** Soft tinted note (e.g. "Allergies on file"). */
export function NoteCard({ tone = "butter", title, children }: { tone?: "butter" | "coral" | "mint" | "sky"; title?: ReactNode; children: ReactNode }) {
  const bg = {
    butter: "bg-[var(--sf-butter)]/50",
    coral: "bg-[var(--sf-coral)]/15",
    mint: "bg-[var(--sf-mint)]/70",
    sky: "bg-[var(--sf-sky)]/60",
  }[tone];
  return (
    <div className={`rounded-[20px] ${bg} px-4 py-3`}>
      {title ? <p className="text-sm font-extrabold text-[var(--sf-ink)]">{title}</p> : null}
      <div className="text-sm font-semibold leading-relaxed text-[var(--sf-soft)]">{children}</div>
    </div>
  );
}

/** Scroll a section of the sheet body into view and move focus there for keyboard users. */
export function useScrollToSection(bodyRef: RefObject<HTMLDivElement | null>) {
  return useCallback(
    (id: string) => {
      const body = bodyRef.current;
      const el = body?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
      if (!body || !el) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const top = el.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 12;
      body.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
      const focusTarget = el.querySelector<HTMLElement>("input:not([disabled]), button:not([disabled])");
      window.setTimeout(() => focusTarget?.focus({ preventScroll: true }), reduce ? 0 : 350);
    },
    [bodyRef],
  );
}

/**
 * Sticky footer for signing sheets: one primary action that adapts to where the parent is
 * (save the form → go to the next signature → done) and a one-line status under it.
 */
export function SigningFooter({
  total,
  signed,
  readOnly,
  onClose,
  onNext,
  save,
}: {
  total: number;
  signed: number;
  readOnly?: boolean;
  onClose: () => void;
  /** Scroll to the next unsigned section. */
  onNext?: () => void;
  /** When the form above still needs saving, the primary becomes this save action. */
  save?: { label: string; busy: boolean; onClick: () => void } | null;
}) {
  const remaining = Math.max(total - signed, 0);
  const all = remaining === 0;
  const status = all ? (
    <span className="inline-flex items-center gap-1.5 text-[var(--sf-sage-deep)]">
      <CheckIcon /> All sections signed
    </span>
  ) : (
    `${remaining} section${remaining !== 1 ? "s" : ""} remaining`
  );

  let primary: ReactNode;
  if (!readOnly && save) {
    primary = (
      <button type="button" className={btnSheetPrimary} onClick={save.onClick} disabled={save.busy} aria-busy={save.busy || undefined}>
        {save.busy ? <Spinner /> : null}
        {save.busy ? "Saving…" : save.label}
      </button>
    );
  } else if (!readOnly && !all && onNext) {
    primary = (
      <button type="button" className={btnSheetPrimary} onClick={onNext}>
        Go to next signature <Arrow />
      </button>
    );
  } else {
    primary = (
      <button type="button" className={readOnly || !all ? `${btnGhostSm} w-full min-h-[52px] text-base` : btnSheetPrimary} onClick={onClose}>
        {readOnly ? "Close" : "Done"}
      </button>
    );
  }

  return (
    <div>
      {primary}
      <p className="mt-2 text-center text-xs font-bold text-[var(--sf-soft)]" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

export function signedLabel(signed: number, total: number) {
  return `${signed} of ${total} signed`;
}

/** Contract titles carry their own "3. " prefix; the step bubble already shows the number. */
export function stripNumber(title: string) {
  return title.replace(/^\d+\.\s*/, "");
}
