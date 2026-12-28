"use client";

import { useEffect, useState } from "react";
import { deleteExpenseReceipt } from "@/app/actions/deleteExpenseReceipt";
import { getExpenseReceiptUrl } from "@/app/actions/getExpenseReceiptUrl";
import { listExpenseReceipts } from "@/app/actions/listExpenseReceipts";
import { uploadExpenseReceipt } from "@/app/actions/uploadExpenseReceipt";
import { COST_GROUPS } from "@/app/lib/budget/money-v2/chart-of-accounts";
import { UPLOAD_ACCEPTED_EXT, displayFileName, validateUploadBatch } from "@/app/parent/_garden/FileDropZone";
import { CheckboxRow, SelectField, SheetSaveFooter, TextArea, TextField } from "@/app/parent/_garden/fields";
import { useUnsavedGuard } from "@/app/parent/_garden/unsaved";
import { AdminConfirm } from "../../_garden/AdminSheet";
import { useNotify } from "../../_garden/feedback";
import { SheetFileList, SheetSection, type SheetFile } from "../../_garden/sheetParts";
import { CATEGORY_EMOJI, supabase, type BudgetExpense } from "../parts";
import { updateExpense } from "./expenseWrites";

const MAX_RECEIPTS = 10;
const RECEIPT_HINT = "PDF, JPG, PNG, WEBP or HEIC · up to 10MB";
const PAYMENT_METHODS = ["Mercury", "Mercury CC", "AMEX -31009", "Zelle", "Venmo"];

const CATEGORY_OPTIONS = COST_GROUPS.flatMap((g) =>
  g.categories.map((c) => ({ value: c, label: `${CATEGORY_EMOJI[c] ?? "💰"} ${c} (${g.label})` })),
);

type Form = {
  name: string;
  amount: string;
  date: string;
  category: string;
  method: string;
  notes: string;
  deductible: boolean;
};

const blank = (today: string): Form => ({ name: "", amount: "", date: today, category: "", method: "", notes: "", deductible: false });
const fromExpense = (e: BudgetExpense): Form => ({
  name: e.expense_name,
  amount: String(e.amount),
  date: e.expense_date,
  category: e.category,
  method: e.payment_method ?? "",
  notes: e.notes ?? "",
  deductible: e.tax_deductible,
});

const receiptPath = (expenseId: string, key: string) => `expenses/${expenseId}/${key}`;

/**
 * The add / edit expense form as sheet parts (body, footer, dialogs), so it can take over the ledger's
 * sheet instead of stacking a second one. `target` is an expense, "new", or null when closed.
 */
export function useExpenseForm({
  target,
  today,
  onSaved,
  onDone,
}: {
  target: BudgetExpense | "new" | null;
  today: string;
  /** Reload the books after any write. */
  onSaved: () => void;
  /** Leave the form (after saving or deleting). */
  onDone: () => void;
}) {
  const notify = useNotify();
  const expense = target === "new" ? null : target;
  const key = target === "new" ? "new" : (target?.id ?? null);

  const [shownKey, setShownKey] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(() => blank(today));
  const [start, setStart] = useState<Form>(form);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [receipts, setReceipts] = useState<SheetFile[]>([]);
  const [receiptsLoading, setReceiptsLoading] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState<{ kind: "upload" | "open" | "delete"; key?: string } | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [pending, setPending] = useState<File[]>([]);

  if (key !== shownKey) {
    setShownKey(key);
    if (key !== null) {
      const next = expense ? fromExpense(expense) : blank(today);
      setForm(next);
      setStart(next);
      setTried(false);
      setReceipts([]);
      setPending([]);
      setReceiptError(null);
      setReceiptsLoading(expense !== null);
    }
  }

  const expenseId = expense?.id ?? null;

  const loadReceipts = async (id: string) => {
    const result = await listExpenseReceipts(id).catch(() => ({ error: "Couldn't load receipts", files: [] }));
    return {
      error: "error" in result && result.error ? result.error : null,
      files: result.files.map((f) => ({ key: f.name, name: displayFileName(f.name) })),
    };
  };

  useEffect(() => {
    if (!expenseId) return;
    let stale = false;
    void loadReceipts(expenseId).then((r) => {
      if (stale) return;
      setReceipts(r.files);
      setReceiptError(r.error);
      setReceiptsLoading(false);
    });
    return () => {
      stale = true;
    };
  }, [expenseId]);

  const dirty = target !== null && (pending.length > 0 || JSON.stringify(form) !== JSON.stringify(start));
  const guard = useUnsavedGuard(dirty);
  const set = <K extends keyof Form>(field: K, value: Form[K]) => setForm((f) => ({ ...f, [field]: value }));

  const amount = Number(form.amount);
  const errors = {
    name: form.name.trim() ? null : "Add a name",
    amount: form.amount.trim() && Number.isFinite(amount) && amount > 0 ? null : "Enter an amount above 0",
    date: /^\d{4}-\d{2}-\d{2}$/.test(form.date) ? null : "Pick a date",
    category: form.category ? null : "Pick a category",
  };
  const invalid = Object.values(errors).some(Boolean);

  const upload = async (id: string, file: File) => {
    const data = new FormData();
    data.append("expenseId", id);
    data.append("file", file);
    const result = await uploadExpenseReceipt(data).catch(() => ({ error: "Upload failed" }));
    return "error" in result ? (result.error ?? "Upload failed") : null;
  };

  const save = async () => {
    setTried(true);
    if (invalid) return;
    setSaving(true);
    const name = form.name.trim();
    const values = {
      expense_name: name,
      category: form.category,
      amount,
      payment_method: form.method.trim() || null,
      expense_date: form.date,
      notes: form.notes.trim() || null,
      tax_deductible: form.deductible,
    };
    let error: string | null;
    const failedReceipts: string[] = [];
    if (expense) {
      error = (await updateExpense(expense.id, values)).error;
    } else {
      const res = await supabase().schema("budget").from("expenses").insert(values).select("id").single();
      error = res.error?.message ?? null;
      if (res.data) {
        for (const file of pending) if (await upload(res.data.id, file)) failedReceipts.push(file.name);
      }
    }
    setSaving(false);
    const ok = notify(
      { error },
      { success: `${expense ? "Expense saved" : "Expense added"} · ${name}`, error: `Couldn't save · ${name}` },
    );
    if (!ok) return;
    if (failedReceipts.length > 0) {
      notify(
        { error: "The expense was saved. Open it to try the receipt again." },
        { success: "", error: `Receipt didn't upload · ${failedReceipts.join(", ")}` },
      );
    }
    onSaved();
    onDone();
  };

  const remove = async () => {
    if (!expense) return;
    setDeleting(true);
    const result = await updateExpense(expense.id, { is_deleted: true });
    setDeleting(false);
    setConfirmDelete(false);
    const ok = notify(result, {
      success: `Expense deleted · ${expense.expense_name}`,
      error: `Couldn't delete · ${expense.expense_name}`,
    });
    if (!ok) return;
    onSaved();
    onDone();
  };

  const addReceipt = async (file: File) => {
    const problem = validateUploadBatch([file], expense ? receipts.length : pending.length, { maxFiles: MAX_RECEIPTS });
    setReceiptError(problem);
    if (problem) return;
    if (!expense) {
      setPending((files) => [...files, file]);
      return;
    }
    setReceiptBusy({ kind: "upload" });
    const error = await upload(expense.id, file);
    notify({ error }, { success: `Receipt uploaded · ${file.name}`, error: `Couldn't upload · ${file.name}` });
    const next = await loadReceipts(expense.id);
    setReceipts(next.files);
    setReceiptError(error ?? next.error);
    setReceiptBusy(null);
  };

  const removeReceipt = async (fileKey: string) => {
    if (!expense) {
      setPending((files) => files.filter((_, i) => String(i) !== fileKey));
      return;
    }
    setReceiptBusy({ kind: "delete", key: fileKey });
    const result = await deleteExpenseReceipt(receiptPath(expense.id, fileKey)).catch(() => ({ error: "Delete failed" }));
    const error = "error" in result ? (result.error ?? null) : null;
    notify({ error }, { success: `Receipt deleted · ${displayFileName(fileKey)}`, error: "Couldn't delete receipt" });
    const next = await loadReceipts(expense.id);
    setReceipts(next.files);
    setReceiptError(error ?? next.error);
    setReceiptBusy(null);
  };

  const openReceipt = async (fileKey: string) => {
    if (!expense) {
      const file = pending[Number(fileKey)];
      if (file) window.open(URL.createObjectURL(file), "_blank", "noopener");
      return;
    }
    // Opened before the request, or the browser would block it as a pop-up.
    const tab = window.open("", "_blank");
    setReceiptBusy({ kind: "open", key: fileKey });
    const result = await getExpenseReceiptUrl(receiptPath(expense.id, fileKey)).catch(() => ({ error: "Couldn't open the receipt" }));
    setReceiptBusy(null);
    if ("url" in result && result.url && tab) {
      tab.opener = null;
      tab.location.href = result.url;
    } else {
      tab?.close();
      setReceiptError(("error" in result && result.error) || "Couldn't open the receipt");
    }
  };

  // Keep a category the list doesn't know, so opening an old expense never changes it.
  const options = CATEGORY_OPTIONS.some((o) => o.value === form.category) || !form.category
    ? CATEGORY_OPTIONS
    : [{ value: form.category, label: `${form.category} (Unsorted)` }, ...CATEGORY_OPTIONS];

  const body = (
    <>
      <SheetSection title="Details">
        <TextField label="Name" value={form.name} onChange={(v) => set("name", v)} error={tried ? errors.name : null} placeholder="e.g. Zoho Mail" />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Amount ($)" type="number" inputMode="decimal" min="0" step="0.01" value={form.amount} onChange={(v) => set("amount", v)} error={tried ? errors.amount : null} placeholder="0.00" />
          <TextField label="Date" type="date" value={form.date} onChange={(v) => set("date", v)} error={tried ? errors.date : null} />
        </div>
        <SelectField label="Category" value={form.category} onChange={(v) => set("category", v)} options={options} error={tried ? errors.category : null} />
        <TextField label="Paid with" optional list="money-v2-methods" value={form.method} onChange={(v) => set("method", v)} placeholder="Card, ACH, check…" />
        <datalist id="money-v2-methods">
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
        <TextArea label="Notes" optional value={form.notes} onChange={(v) => set("notes", v)} rows={3} />
        <CheckboxRow checked={form.deductible} onChange={(v) => set("deductible", v)}>
          Tax deductible
        </CheckboxRow>
      </SheetSection>
      <SheetSection title="Receipts">
        <SheetFileList
          files={expense ? receipts : pending.map((f, i) => ({ key: String(i), name: f.name }))}
          loading={receiptsLoading}
          onOpen={openReceipt}
          onDelete={removeReceipt}
          openingKey={receiptBusy?.kind === "open" ? receiptBusy.key : null}
          deletingKey={receiptBusy?.kind === "delete" ? receiptBusy.key : null}
          onUpload={addReceipt}
          uploading={receiptBusy?.kind === "upload"}
          max={MAX_RECEIPTS}
          accept={UPLOAD_ACCEPTED_EXT}
          hint={RECEIPT_HINT}
          error={receiptError}
        />
      </SheetSection>
      {expense ? (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="min-h-11 w-full rounded-full text-sm font-extrabold text-[#b4493e] transition hover:bg-[var(--sf-coral)]/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
        >
          Delete expense
        </button>
      ) : null}
    </>
  );

  return {
    title: expense ? "Edit expense" : "New expense",
    note: expense?.expense_name,
    body,
    footer: (
      <SheetSaveFooter
        label={expense ? "Save changes" : "Add expense"}
        busy={saving}
        disabled={!dirty}
        onClick={save}
        status={tried && invalid ? "Check the highlighted fields" : dirty ? "Unsaved changes" : undefined}
      />
    ),
    /** Runs the action now, or after "Discard changes?" when something is unsaved. */
    leave: guard.confirm,
    dialogs: (
      <>
        {guard.dialog}
        <AdminConfirm
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={remove}
          title="Delete this expense?"
          body={`${expense?.expense_name ?? ""} will be removed from every budget tab.`}
          confirmLabel="Delete"
          busyLabel="Deleting…"
          busy={deleting}
        />
      </>
    ),
  };
}
