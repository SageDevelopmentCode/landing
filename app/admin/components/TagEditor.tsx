"use client";

import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import { Plus } from "lucide-react";
import { updateWaitlistTags, updateContactTags } from "../../actions/updateLeadTags";
import { useToast } from "@/app/_garden/toast";
import { Spinner, btnSageSm } from "@/app/parent/_garden/ui";
import { inputCls } from "@/app/parent/_garden/fields";
import { AdminDialog } from "../_garden/AdminSheet";
import { TINT_HEX, TINT_PILL, TagChip, tagTint } from "../_garden/status";

export const PREDEFINED_TAGS = [
  "facebook lead",
  "instagram lead",
  "open house",
  "referral",
  "website",
  "walk-in",
  "scholarship",
  "sibling",
  "follow-up",
  "need to email",
  "need to call",
  "call back",
];

interface TagEditorProps {
  tags: string[];
  leadId: string;
  leadType: "waitlist" | "contact";
  onTagsChange?: (leadId: string, newTags: string[]) => void;
  /** Used in the dialog title and toasts. */
  leadName?: string;
}

/** Inline-style colours for a tag (Garden palette). Garden UI should use `TagChip` / `tagTint` instead. */
export function getTagColor(tag: string) {
  return TINT_HEX[tagTint(tag)];
}

export function TagEditor({ tags, leadId, leadType, onTagsChange, leadName }: TagEditorProps) {
  // Optimistic tags while a save runs; otherwise the prop is the source of truth.
  const [pendingTags, setPendingTags] = useState<string[] | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const currentTags = pendingTags ?? tags;

  const saveTags = (newTags: string[], previous: string[]) => {
    setPendingTags(newTags);
    startTransition(async () => {
      const action = leadType === "waitlist" ? updateWaitlistTags : updateContactTags;
      const result = await action(leadId, newTags);
      if (result?.success === false) {
        setPendingTags(previous);
        toast.show({
          tone: "error",
          title: "Couldn't save tags",
          message: result.error || "Please try again.",
          action: { label: "Try again", onClick: () => saveTags(newTags, previous) },
        });
        return;
      }
      if (onTagsChange) {
        onTagsChange(leadId, newTags);
        setPendingTags(null);
      }
    });
  };

  const addTag = (raw: string) => {
    const tag = raw.trim().toLowerCase();
    if (!tag || currentTags.includes(tag)) return;
    setInputValue("");
    saveTags([...currentTags, tag], currentTags);
  };

  const removeTag = (tag: string) => {
    saveTags(
      currentTags.filter((t) => t !== tag),
      currentTags,
    );
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(inputValue);
    } else if (e.key === "Backspace" && inputValue === "" && currentTags.length > 0) {
      removeTag(currentTags[currentTags.length - 1]);
    }
  };

  // Closing (Esc, ×, backdrop) discards an unsubmitted tag, like Escape did in the old inline editor.
  const close = () => {
    setInputValue("");
    setOpen(false);
  };

  const suggestions = PREDEFINED_TAGS.filter(
    (t) => !currentTags.includes(t) && (inputValue === "" || t.includes(inputValue.toLowerCase())),
  );

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1" data-row-stop onClick={(e) => e.stopPropagation()}>
      {currentTags.map((tag) => (
        <TagChip key={tag} tag={tag} size="xs" onRemove={() => removeTag(tag)} disabled={isPending} />
      ))}
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
        aria-label={`Add tag${leadName ? ` for ${leadName}` : ""}`}
        className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-xs font-extrabold text-[var(--sf-soft)]/80 ring-1 ring-dashed ring-[var(--sf-ink)]/20 transition hover:bg-[var(--sf-mint)]/60 hover:text-[var(--sf-sage-deep)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
      >
        {isPending ? <Spinner className="h-3 w-3" /> : <Plus className="h-3 w-3" aria-hidden="true" />}
        {currentTags.length === 0 ? "tag" : null}
      </button>

      <AdminDialog open={open} onClose={close} title={leadName ? `Tags · ${leadName}` : "Tags"} layer="top">
        <div className="mt-4 flex flex-col gap-4">
          <div className="flex min-h-8 flex-wrap gap-1.5" aria-live="polite">
            {currentTags.length === 0 ? (
              <p className="text-sm font-semibold text-[var(--sf-soft)]">No tags yet.</p>
            ) : (
              currentTags.map((tag) => <TagChip key={tag} tag={tag} onRemove={() => removeTag(tag)} disabled={isPending} />)
            )}
          </div>
          <div className="flex gap-2">
            <label htmlFor={`tag-input-${leadId}`} className="sr-only">
              New tag
            </label>
            <input
              id={`tag-input-${leadId}`}
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="add tag…"
              className={inputCls}
              data-autofocus
              disabled={isPending}
            />
            <button
              type="button"
              onClick={() => {
                addTag(inputValue);
                inputRef.current?.focus();
              }}
              disabled={!inputValue.trim() || isPending}
              className={`${btnSageSm} shrink-0`}
            >
              Add
            </button>
          </div>
          {suggestions.length > 0 ? (
            <div>
              <p className="mb-2 text-xs font-extrabold text-[var(--sf-soft)]">Suggestions</p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      addTag(s);
                      inputRef.current?.focus();
                    }}
                    disabled={isPending}
                    className={`inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-extrabold opacity-80 transition hover:opacity-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-50 cursor-pointer ${TINT_PILL[tagTint(s)]}`}
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <p className="text-xs font-semibold text-[var(--sf-soft)]">Press Enter or comma to add. Tags save right away.</p>
        </div>
      </AdminDialog>
    </div>
  );
}
