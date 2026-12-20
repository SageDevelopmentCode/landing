"use client";

import { Children, useRef, useState, type ReactNode } from "react";
import { ExternalLink, FileText, Trash2, Upload } from "lucide-react";
import { CheckIcon, Spinner, btnGhostSm } from "@/app/parent/_garden/ui";
import { AdminConfirm } from "./AdminSheet";

/**
 * Garden replacements for `app/components/SidebarPrimitives` inside admin sheets.
 * Same signatures and the same rule: empty fields and empty sections render nothing.
 */

export function SheetSection({
  title,
  children,
  action,
  className = "",
}: {
  title: ReactNode;
  children: ReactNode;
  /** Small control on the right of the title (Edit, Copy…). */
  action?: ReactNode;
  className?: string;
}) {
  const kids = Children.toArray(children).filter(Boolean);
  if (kids.length === 0) return null;
  return (
    <section className={`mb-4 rounded-[24px] bg-white p-4 ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-base font-extrabold leading-tight">{title}</h3>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

export function SheetField({ label, value }: { label: string; value: string | number | null | boolean | undefined }) {
  if (value == null || value === false || value === "") return null;
  const display = value === true ? "Yes" : value;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-xs font-bold text-[var(--sf-soft)]">{label}</span>
      <span className="break-words text-[15px] font-semibold text-[var(--sf-ink)]">{String(display)}</span>
    </div>
  );
}

/** Two columns of SheetFields at ≥sm. */
export function SheetFieldGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>;
}

/**
 * A "send this email" style button with idle / sending / sent / error states and its own error line.
 * The caller keeps its existing state and handler; this only renders it.
 */
export function SendButton({
  label,
  sending,
  sent,
  error,
  onClick,
  disabled,
  title,
  sentLabel = "Sent!",
}: {
  label: string;
  sending: boolean;
  sent: boolean;
  error?: string | null;
  onClick: () => void;
  disabled?: boolean;
  /** Why the button is disabled, e.g. "No parent email on file". */
  title?: string;
  /** Text once sent (default "Sent!"), e.g. "Thank You Sent ✓". */
  sentLabel?: string;
}) {
  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={onClick}
        disabled={sending || sent || disabled}
        aria-busy={sending || undefined}
        title={title}
        className={`${btnGhostSm} w-full justify-start text-left ${sent ? "!bg-[var(--sf-mint)] !text-[var(--sf-sage-deep)] !opacity-100" : ""}`}
      >
        {sending ? <Spinner /> : sent ? <CheckIcon className="h-4 w-4" /> : <span aria-hidden="true">✉️</span>}
        <span className="min-w-0 flex-1 truncate">{sending ? "Sending…" : sent ? sentLabel : label}</span>
      </button>
      {error ? (
        <p role="alert" className="mt-1 px-2 text-xs font-bold text-[var(--sf-coral-deep)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export type SheetFile = { key: string; name: string };

/**
 * File list for a sheet section (health forms, immunization records, receipts): each file has
 * Open and Delete (Delete asks first), plus a drop zone / upload button while under `max`.
 * The caller owns the network calls and the busy keys.
 */
export function SheetFileList({
  files,
  loading,
  onOpen,
  onDelete,
  openingKey,
  deletingKey,
  onUpload,
  uploading,
  max = Infinity,
  accept,
  hint,
  dropLabel = "Drop a file or click to upload",
  uploadingLabel = "Uploading…",
  error,
  emptyLabel,
}: {
  files: SheetFile[];
  loading?: boolean;
  onOpen: (key: string) => void;
  onDelete?: (key: string) => void;
  openingKey?: string | null;
  deletingKey?: string | null;
  onUpload?: (file: File) => void;
  uploading?: boolean;
  max?: number;
  accept?: string;
  /** Small line under the drop label, e.g. "PDF, JPEG, PNG · max 10 MB". */
  hint?: string;
  dropLabel?: string;
  uploadingLabel?: string;
  error?: string | null;
  /** Shown when there are no files and no upload. */
  emptyLabel?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const confirmFile = files.find((f) => f.key === confirmKey);

  if (loading) {
    return <p className="text-sm font-semibold text-[var(--sf-soft)]">Loading…</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {files.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {files.map((f) => (
            <li key={f.key} className="flex min-h-11 items-center gap-2 rounded-[16px] bg-[var(--sf-cream)] py-1 pl-3 pr-1 ring-1 ring-[var(--sf-ink)]/[0.06]">
              <FileText className="h-4 w-4 shrink-0 text-[var(--sf-soft)]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{f.name}</span>
              <button
                type="button"
                onClick={() => onOpen(f.key)}
                disabled={openingKey === f.key}
                title="Open"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--sf-soft)] transition hover:bg-white hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-40 cursor-pointer"
              >
                {openingKey === f.key ? <Spinner /> : <ExternalLink className="h-4 w-4" aria-hidden="true" />}
                <span className="sr-only">Open {f.name}</span>
              </button>
              {onDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmKey(f.key)}
                  disabled={deletingKey === f.key}
                  title="Delete"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--sf-soft)] transition hover:bg-[var(--sf-coral)]/20 hover:text-[var(--sf-coral-deep)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-40 cursor-pointer"
                >
                  {deletingKey === f.key ? <Spinner /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                  <span className="sr-only">Delete {f.name}</span>
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : !onUpload && emptyLabel ? (
        <p className="text-sm font-semibold text-[var(--sf-soft)]">{emptyLabel}</p>
      ) : null}

      {onUpload && files.length < max ? (
        <>
          <button
            type="button"
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files[0];
              if (f && !uploading) onUpload(f);
            }}
            onClick={() => {
              if (!uploading) inputRef.current?.click();
            }}
            aria-disabled={uploading || undefined}
            className={`flex min-h-[72px] w-full flex-col items-center justify-center gap-1 rounded-[18px] border-2 border-dashed px-3 py-3 text-center transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${
              dragging ? "border-[var(--sf-sage)] bg-[var(--sf-mint)]/50" : "border-[var(--sf-ink)]/15 bg-[var(--sf-cream)] hover:border-[var(--sf-sage)]/60"
            } ${uploading ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
          >
            <span className="flex items-center gap-1.5 text-sm font-extrabold text-[var(--sf-ink)]">
              {uploading ? <Spinner /> : <Upload className="h-4 w-4" aria-hidden="true" />}
              {uploading ? uploadingLabel : dropLabel}
            </span>
            {hint ? <span className="text-xs font-semibold text-[var(--sf-soft)]">{hint}</span> : null}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            className="hidden"
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUpload(f);
              e.target.value = "";
            }}
          />
        </>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">
          {error}
        </p>
      ) : null}

      {onDelete ? (
        <AdminConfirm
          open={!!confirmFile}
          onClose={() => setConfirmKey(null)}
          onConfirm={() => {
            if (confirmFile) onDelete(confirmFile.key);
            setConfirmKey(null);
          }}
          title={`Delete ${confirmFile?.name ?? "this file"}?`}
          body="This can't be undone."
          confirmLabel="Delete"
        />
      ) : null}
    </div>
  );
}
