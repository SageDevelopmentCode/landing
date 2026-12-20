"use client";

import {
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import { Plus } from "lucide-react";
import { useToast } from "@/app/_garden/toast";
import { CheckIcon, Spinner, btnSageSm } from "@/app/parent/_garden/ui";
import { inputCls } from "@/app/parent/_garden/fields";
import { AdminDialog } from "./AdminSheet";
import { resultOk, type ActionResult } from "./feedback";
import { TINT_PILL, TagChip, tagTint } from "./status";

/**
 * Inline tag editor for any record: removable chips plus a "+" button that opens a dialog
 * (bottom sheet on phones) with preset toggles and a custom-tag input. Saves right away,
 * optimistic, with an error toast + Try again. The caller supplies the save action.
 *
 * Wraps itself in `data-row-stop`, so it works inside DataTable rows and Board cards.
 */
export function TagPicker({
  tags,
  presets = [],
  onSave,
  onSaved,
  recordName,
  normalize = (raw) => raw.trim(),
  presetsLabel = "Preset Tags",
  placeholder = "Custom tag…",
  emptyLabel,
  size = "xs",
  removableInline = true,
  allowCustom = true,
}: {
  tags: string[];
  /** Shown as toggles in the dialog (✓ when on). */
  presets?: readonly string[];
  /** Persist the full new tag list. Return the action's `{ success, error }`. */
  onSave: (next: string[]) => Promise<ActionResult>;
  /** Called with the saved list once the action succeeds. */
  onSaved?: (next: string[]) => void;
  /** Dialog title and toasts ("Tags · Ava R."). */
  recordName?: string;
  /** How a typed tag is cleaned before adding (Leads lowercases). */
  normalize?: (raw: string) => string;
  presetsLabel?: string;
  placeholder?: string;
  /** Text on the add button when there are no tags (e.g. "Add tag"). Icon-only when unset. */
  emptyLabel?: string;
  size?: "xs" | "sm";
  /** Show × on the inline chips. */
  removableInline?: boolean;
  /** Show the custom-tag input (off = presets only). */
  allowCustom?: boolean;
}) {
  const [pendingTags, setPendingTags] = useState<string[] | null>(null);
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const toast = useToast();
  const current = pendingTags ?? tags;

  const save = (next: string[], previous: string[]) => {
    setPendingTags(next);
    startTransition(async () => {
      let result: ActionResult = null;
      try {
        result = await onSave(next);
      } catch {
        result = null;
      }
      if (!resultOk(result)) {
        setPendingTags(previous);
        toast.show({
          tone: "error",
          title: `Couldn't save tags${recordName ? ` · ${recordName}` : ""}`,
          message: result?.error || "Please try again.",
          action: { label: "Try again", onClick: () => save(next, previous) },
        });
        return;
      }
      onSaved?.(next);
      setPendingTags(null);
    });
  };

  const add = (raw: string) => {
    const tag = normalize(raw);
    setInput("");
    if (!tag || current.includes(tag)) return;
    save([...current, tag], current);
  };
  const remove = (tag: string) =>
    save(
      current.filter((t) => t !== tag),
      current,
    );
  const toggle = (tag: string) =>
    current.includes(tag) ? remove(tag) : add(tag);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      add(input);
    }
  };

  const close = () => {
    setInput("");
    setOpen(false);
  };

  const custom = current.filter((t) => !presets.includes(t));

  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-1"
      data-row-stop
      onClick={(e) => e.stopPropagation()}
    >
      {current.map((tag) => (
        <TagChip
          key={tag}
          tag={tag}
          size={size}
          onRemove={removableInline ? () => remove(tag) : undefined}
          disabled={isPending}
        />
      ))}
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={isPending}
        aria-label={`Edit tags${recordName ? ` for ${recordName}` : ""}`}
        className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-xs font-extrabold text-[var(--sf-soft)]/80 ring-1 ring-dashed ring-[var(--sf-ink)]/20 transition hover:bg-[var(--sf-mint)]/60 hover:text-[var(--sf-sage-deep)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-60 cursor-pointer"
      >
        {isPending ? (
          <Spinner className="h-3 w-3" />
        ) : (
          <Plus className="h-3 w-3" aria-hidden="true" />
        )}
        {current.length === 0 && emptyLabel ? (
          <span aria-hidden="true">{emptyLabel}</span>
        ) : null}
      </button>

      <AdminDialog
        open={open}
        onClose={close}
        title={recordName ? `Tags · ${recordName}` : "Tags"}
        layer="top"
      >
        <div className="mt-4 flex flex-col gap-4">
          {presets.length > 0 ? (
            <div>
              <p className="mb-2 text-xs font-extrabold text-[var(--sf-soft)]">
                {presetsLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((tag) => {
                  const on = current.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(tag)}
                      disabled={isPending}
                      className={`inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-50 cursor-pointer ${
                        on
                          ? `${TINT_PILL[tagTint(tag)]} ring-2 ring-current/30`
                          : "bg-white text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/10 hover:text-[var(--sf-ink)]"
                      }`}
                    >
                      {on ? (
                        <CheckIcon className="h-3 w-3" />
                      ) : (
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      )}
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          {custom.length > 0 || presets.length === 0 ? (
            <div className="flex min-h-8 flex-wrap gap-1.5" aria-live="polite">
              {current.length === 0 ? (
                <p className="text-sm font-semibold text-[var(--sf-soft)]">
                  No tags yet.
                </p>
              ) : (
                (presets.length > 0 ? custom : current).map((tag) => (
                  <TagChip
                    key={tag}
                    tag={tag}
                    onRemove={() => remove(tag)}
                    disabled={isPending}
                  />
                ))
              )}
            </div>
          ) : null}
          {allowCustom ? (
            <div className="flex gap-2">
              <label className="sr-only" htmlFor={inputId}>
                New tag
              </label>
              <input
                id={inputId}
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={placeholder}
                className={inputCls}
                data-autofocus={presets.length === 0 ? true : undefined}
                disabled={isPending}
              />
              <button
                type="button"
                onClick={() => {
                  add(input);
                  inputRef.current?.focus();
                }}
                disabled={!input.trim() || isPending}
                className={`${btnSageSm} shrink-0`}
              >
                {isPending ? <Spinner /> : null}
                Add
              </button>
            </div>
          ) : null}
          <p className="text-xs font-semibold text-[var(--sf-soft)]">
            Tags save right away.
          </p>
        </div>
      </AdminDialog>
    </div>
  );
}
