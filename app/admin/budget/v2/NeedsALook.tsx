"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useToast } from "@/app/_garden/toast";
import type { ExpenseInput } from "@/app/lib/budget/money-v2/analyze";
import { longMonth, shortDate } from "@/app/lib/budget/money-v2/period";
import { reviewCount, type Fix, type Review } from "@/app/lib/budget/money-v2/review";
import { Spinner, btnInkSm, btnGhostSm } from "@/app/parent/_garden/ui";
import type { Drill } from "./MoneySheet";
import { updateExpense } from "./expenseWrites";
import { plural, usdExact } from "./theme";

/** Likely mistakes in the books. Nothing changes until someone taps a fix, and each fix can be undone. */
export function NeedsALook({ review, onSaved, open }: { review: Review; onSaved: () => void; open: (drill: Drill) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const count = reviewCount(review);
  if (count === 0) return null;

  const move = async (moves: { id: string; name: string; category: string }[], done: string, undo?: () => void) => {
    const results = await Promise.all(moves.map((m) => updateExpense(m.id, { category: m.category })));
    const failed = moves.filter((_, i) => results[i].error);
    if (failed.length < moves.length) onSaved();
    if (failed.length > 0) {
      toast.show({
        tone: "error",
        title: `Couldn't move · ${failed.map((f) => f.name).join(", ")}`,
        message: results.find((r) => r.error)?.error ?? undefined,
        action: { label: "Try again", onClick: () => void move(failed, done) },
      });
    } else {
      toast.show({ tone: "success", title: done, action: undo ? { label: "Undo", onClick: undo } : undefined });
    }
  };

  const apply = async (fixes: Fix[], key: string) => {
    setBusy(key);
    const name = fixes.length === 1 ? fixes[0].expense.expense_name.trim() : plural(fixes.length, "expense");
    await move(
      fixes.map((f) => ({ id: f.expense.id, name: f.expense.expense_name, category: f.to })),
      fixes.length === 1 ? `Moved to ${fixes[0].to} · ${name}` : `Moved ${name}`,
      () => void move(fixes.map((f) => ({ id: f.expense.id, name: f.expense.expense_name, category: f.expense.category })), `Moved back · ${name}`),
    );
    setBusy(null);
  };

  const list = (title: string, note: string, icon: string, items: ExpenseInput[]) => {
    const ids = new Set(items.map((e) => e.id));
    return () => open({ title, note, icon, everything: true, match: (e) => e.kind === "out" && ids.has(e.id) });
  };

  const others = [
    review.unsorted.length > 0
      ? {
          key: "unsorted",
          text: `${plural(review.unsorted.length, "expense")} filed under an income or unknown category`,
          onClick: list("Needs a category", "Pick the right category for each", "❓", review.unsorted),
        }
      : null,
    review.adjustments.length > 0
      ? {
          key: "adjustments",
          text: `${plural(review.adjustments.length, "Amex adjustment")} filed under Other with no explanation`,
          onClick: list("Amex adjustments", "What were these for?", "💳", review.adjustments),
        }
      : null,
    review.duplicates.length > 0
      ? {
          key: "duplicates",
          text: `${plural(review.duplicates.length, "possible duplicate")}: same name, amount and day`,
          onClick: list("Possible duplicates", "Same name, amount and day", "👯", review.duplicates.flat()),
        }
      : null,
  ].filter((x) => x !== null);

  return (
    <section aria-labelledby="v2-review" className="rounded-[24px] bg-[var(--sf-butter)]/70 px-4 py-2">
      <h2 id="v2-review">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((x) => !x)}
          className="flex min-h-11 w-full items-center gap-3 rounded-2xl text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
        >
          <span className="text-2xl" aria-hidden="true">🔎</span>
          <span className="min-w-0 flex-1">
            <span className="sf-display text-lg leading-tight">{plural(count, "thing needs", "things need")} a look</span>
            {review.fixes.length > 0 ? (
              <span className="block text-xs font-bold text-[var(--sf-soft)]">{review.fixes.length} can be fixed with one tap</span>
            ) : null}
          </span>
          <ChevronDown className={`h-5 w-5 transition-transform ${expanded ? "" : "-rotate-90"}`} aria-hidden="true" />
        </button>
      </h2>
      {expanded ? (
        <div className="mb-2 mt-2 flex flex-col gap-2">
          {review.fixes.map((f) => (
            <div key={f.expense.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-white px-4 py-3">
              <div className="min-w-0 flex-1 basis-64">
                <p className="truncate text-sm font-extrabold">
                  {f.expense.expense_name.trim()} · {usdExact(Math.round(f.expense.amount * 100))}
                </p>
                <p className="text-xs font-semibold text-[var(--sf-soft)]">
                  {f.why}. {shortDate(f.expense.expense_date)}, filed under {f.expense.category}.
                </p>
              </div>
              <button type="button" className={btnGhostSm} disabled={busy !== null} onClick={() => apply([f], f.expense.id)}>
                {busy === f.expense.id ? <Spinner /> : null}
                Move to {f.to}
              </button>
            </div>
          ))}
          {review.fixes.length > 1 ? (
            <button type="button" className={`${btnInkSm} self-start`} disabled={busy !== null} onClick={() => apply(review.fixes, "all")}>
              {busy === "all" ? <Spinner /> : null}
              Move all {review.fixes.length}
            </button>
          ) : null}
          {others.length > 0 || review.missingMonths.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {others.map((o) => (
                <li key={o.key}>
                  <button
                    type="button"
                    onClick={o.onClick}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl px-3 text-left text-sm font-bold transition hover:bg-white/70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                  >
                    {o.text}
                    <span className="shrink-0 font-extrabold">Look →</span>
                  </button>
                </li>
              ))}
              {review.missingMonths.length > 0 ? (
                <li className="flex min-h-11 items-center px-3 text-sm font-bold">
                  No expenses imported yet for {review.missingMonths.map(longMonth).join(", ")}
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
