"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { gardenColors as colors, gardenRadius as radius } from "../../_garden/tokens";
import AdminSheet, { AdminConfirm } from "../../_garden/AdminSheet";
import { DataTable, type DataColumn } from "../../_garden/table";
import { StatusPill } from "../../_garden/status";
import { useNotify } from "../../_garden/feedback";
import { Segmented } from "@/app/parent/_garden/tabs";
import { EmptyState } from "@/app/parent/_garden/states";
import { IconButton, PencilIcon, TrashIcon } from "@/app/parent/_garden/fields";
import { btnGhostSm, btnSageSm, btnSheetPrimary } from "@/app/parent/_garden/ui";
import { ChevronDown } from "lucide-react";
import { Upload, Trash2, FileText, Download, X } from "lucide-react";
import { uploadExpenseReceipt } from "@/app/actions/uploadExpenseReceipt";
import { deleteExpenseReceipt } from "@/app/actions/deleteExpenseReceipt";
import { listExpenseReceipts } from "@/app/actions/listExpenseReceipts";
import { getExpenseReceiptUrl } from "@/app/actions/getExpenseReceiptUrl";
import type { FileObject } from "@supabase/storage-js";
import { austinDate, austinMonth } from "@/app/lib/budget/money-v2/period";
import {
  BudgetExpense,
  dbResult,
  BudgetLineItem,
  CATEGORIES,
  CATEGORY_EMOJI,
  CIRC,
  DatePicker,
  ExpenseSpendingBreakdown,
  MonthPicker,
  RADIUS,
  SLICE_COLORS,
  cardStyle,
  fmt,
  inputStyle,
  supabase,
} from "../parts";


// ─── Expenses Tab ─────────────────────────────────────────────────────────────

export function ExpensesTab({
  expenses,
  lineItems,
  onRefresh,
}: {
  expenses: BudgetExpense[];
  lineItems: BudgetLineItem[];
  onRefresh: () => void;
}) {
  const db = supabase();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<BudgetExpense>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [filterMonth, setFilterMonth] = useState(() =>
    austinMonth(new Date()),
  );
  const [filterCat, setFilterCat] = useState("");
  const [categorySidebar, setCategorySidebar] = useState<string | null>(null);
  const [view, setView] = useState<"monthly" | "daily" | "category" | "trend">(
    "monthly",
  );
  const [collapsedMonths, setCollapsedMonths] = useState<Set<string>>(
    new Set(),
  );
  const [collapsedDays, setCollapsedDays] = useState<Set<string>>(new Set());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [collapsedCatMonths, setCollapsedCatMonths] = useState<Set<string>>(
    new Set(),
  );
  const [newExp, setNewExp] = useState({
    expense_name: "",
    category: CATEGORIES[0],
    amount: "",
    payment_method: "",
    expense_date: austinDate(new Date()),
    notes: "",
    tax_deductible: false,
  });
  const [saving, setSaving] = useState(false);

  // Receipt upload state
  const [receiptFiles, setReceiptFiles] = useState<FileObject[]>([]);
  const [isLoadingReceipts, setIsLoadingReceipts] = useState(false);
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);
  const [isDraggingReceipt, setIsDraggingReceipt] = useState(false);
  const [deletingReceiptPath, setDeletingReceiptPath] = useState<string | null>(
    null,
  );
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [loadingPreviewPath, setLoadingPreviewPath] = useState<string | null>(
    null,
  );
  const receiptInputRef = useRef<HTMLInputElement>(null);
  const [newPendingReceipts, setNewPendingReceipts] = useState<File[]>([]);
  const [isDraggingNewReceipt, setIsDraggingNewReceipt] = useState(false);
  const [newReceiptError, setNewReceiptError] = useState<string | null>(null);
  const newReceiptInputRef = useRef<HTMLInputElement>(null);
  const receiptCacheRef = useRef<Map<string, FileObject[]>>(new Map());

  const MAX_RECEIPT_FILES = 10;
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const ACCEPTED_TYPES = [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
  ];

  async function loadReceipts(expenseId: string) {
    setIsLoadingReceipts(true);
    setReceiptError(null);
    const result = await listExpenseReceipts(expenseId);
    if ("error" in result && result.error) {
      setReceiptError(result.error);
    } else {
      const files = result.files as FileObject[];
      receiptCacheRef.current.set(expenseId, files);
      setReceiptFiles(files);
    }
    setIsLoadingReceipts(false);
  }

  useEffect(() => {
    if (editingId === null) {
      setReceiptError(null);
      return;
    }
    if (receiptCacheRef.current.has(editingId)) {
      setReceiptFiles(receiptCacheRef.current.get(editingId)!);
      return;
    }
    loadReceipts(editingId);
  }, [editingId]);

  useEffect(() => {
    setCategorySidebar(null);
  }, [filterMonth, filterCat]);

  async function handleReceiptUpload(file: File) {
    if (!editingId) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setReceiptError(
        "File type not supported. Use PDF, JPEG, PNG, WEBP, or HEIC.",
      );
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setReceiptError("File exceeds 10 MB limit.");
      return;
    }
    if (receiptFiles.length >= MAX_RECEIPT_FILES) {
      setReceiptError(`Maximum ${MAX_RECEIPT_FILES} files allowed.`);
      return;
    }
    setReceiptError(null);
    setIsUploadingReceipt(true);
    const fd = new FormData();
    fd.append("expenseId", editingId);
    fd.append("file", file);
    const result = await uploadExpenseReceipt(fd);
    notify("error" in result ? { error: result.error } : {}, {
      success: `Receipt uploaded · ${file.name}`,
      error: `Couldn't upload · ${file.name}`,
      retry: () => handleReceiptUpload(file),
    });
    if ("error" in result && result.error) {
      setReceiptError(result.error);
    } else {
      await loadReceipts(editingId);
    }
    setIsUploadingReceipt(false);
  }

  async function handleReceiptDelete(path: string) {
    setDeletingReceiptPath(path);
    const result = await deleteExpenseReceipt(path);
    notify("error" in result ? { error: result.error } : {}, {
      success: `Receipt deleted · ${path.split("/").pop()?.replace(/^\d+-/, "") ?? ""}`,
      error: "Couldn't delete receipt",
      retry: () => handleReceiptDelete(path),
    });
    if ("error" in result && result.error) {
      setReceiptError(result.error);
    } else if (editingId) {
      await loadReceipts(editingId);
    }
    setDeletingReceiptPath(null);
  }

  async function handleReceiptDownload(path: string, fileName: string) {
    setLoadingPreviewPath(path);
    const result = await getExpenseReceiptUrl(path);
    if ("error" in result) {
      setReceiptError(result.error ?? "Unknown error");
    } else {
      const a = document.createElement("a");
      a.href = result.url;
      a.download = fileName.replace(/^\d+-/, "");
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    setLoadingPreviewPath(null);
  }

  const filtered = expenses.filter((e) => {
    if (filterMonth && !e.expense_date.startsWith(filterMonth)) return false;
    if (filterCat && e.category !== filterCat) return false;
    return true;
  });
  const total = filtered
    .filter((e) => e.category !== "Savings")
    .reduce((s, e) => s + Number(e.amount), 0);

  // Group by month for monthly view
  const byMonth = filtered.reduce<Record<string, BudgetExpense[]>>((acc, e) => {
    const key = e.expense_date.slice(0, 7);
    (acc[key] ??= []).push(e);
    return acc;
  }, {});
  const months = Object.keys(byMonth).sort().reverse();

  // Group by day for daily view
  const byDay = filtered.reduce<Record<string, BudgetExpense[]>>((acc, e) => {
    (acc[e.expense_date] ??= []).push(e);
    return acc;
  }, {});

  // All days in the selected month up to today (only days that have actually passed)
  const todayStr = austinDate(new Date());
  const daysInView: string[] = (() => {
    if (!filterMonth)
      return Object.keys(byDay)
        .filter((d) => d <= todayStr)
        .sort()
        .reverse();
    const [y, m] = filterMonth.split("-").map(Number);
    const count = new Date(y, m, 0).getDate();
    return Array.from({ length: count }, (_, i) => {
      const d = String(i + 1).padStart(2, "0");
      return `${filterMonth}-${d}`;
    })
      .filter((d) => d <= todayStr)
      .reverse();
  })();

  function toggleDay(key: string) {
    setCollapsedDays((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleMonth(key: string) {
    setCollapsedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleCatMonth(key: string) {
    setCollapsedCatMonths((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function formatMonthLabel(key: string) {
    const [year, month] = key.split("-");
    const date = new Date(Number(year), Number(month) - 1, 1);
    return date.toLocaleString("default", { month: "long", year: "numeric" });
  }

  // By category analytics
  const byCat = filtered.reduce<Record<string, number>>((acc, e) => {
    const cat = e.category ?? "Uncategorized";
    acc[cat] = (acc[cat] ?? 0) + Number(e.amount);
    return acc;
  }, {});

  const categorySidebarExpenses = categorySidebar
    ? filtered
        .filter(
          (e) => e.category === categorySidebar && e.category !== "Savings",
        )
        .sort(
          (a, b) =>
            b.expense_date.localeCompare(a.expense_date) ||
            a.expense_name.localeCompare(b.expense_name),
        )
    : [];

  const categorySidebarTotal = categorySidebarExpenses.reduce(
    (s, e) => s + Number(e.amount),
    0,
  );

  function openExpenseFromCategorySidebar(exp: BudgetExpense) {
    setCategorySidebar(null);
    setEditingId(exp.id);
    setEditValues({ ...exp });
  }

  // Budget vs. actual by category
  const plannedByCat = lineItems.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] =
      (acc[item.category] ?? 0) + Number(item.planned_amount);
    return acc;
  }, {});

  const allBudgetCats = Array.from(
    new Set([...Object.keys(plannedByCat), ...Object.keys(byCat)]),
  );
  const budgetRows = allBudgetCats
    .map((cat) => {
      const actual = byCat[cat] ?? 0;
      const planned = plannedByCat[cat] ?? 0;
      const variance = planned - actual;
      const pct = planned > 0 ? actual / planned : null;
      const over = planned > 0 && actual > planned;
      return { cat, actual, planned, variance, pct, over };
    })
    .sort((a, b) => b.actual - a.actual)
    .map((row, i) => ({
      ...row,
      color: SLICE_COLORS[i % SLICE_COLORS.length],
    }));

  const totalBudgetPlanned = budgetRows.reduce((s, r) => s + r.planned, 0);
  const totalBudgetActual = budgetRows.reduce((s, r) => s + r.actual, 0);
  const totalBudgetVariance = totalBudgetPlanned - totalBudgetActual;

  // Trend: group by month across ALL months (ignore filterMonth), respect filterCat
  const trendFiltered = expenses.filter((e) => {
    if (e.is_deleted) return false;
    if (filterCat && e.category !== filterCat) return false;
    return true;
  });
  const trendByMonth = trendFiltered.reduce<Record<string, BudgetExpense[]>>(
    (acc, e) => {
      const key = e.expense_date.slice(0, 7);
      (acc[key] ??= []).push(e);
      return acc;
    },
    {},
  );
  const trendMonths = Object.keys(trendByMonth).sort();
  const maxMonthTotal = Math.max(
    ...trendMonths.map((m) =>
      trendByMonth[m].reduce((s, e) => s + Number(e.amount), 0),
    ),
    1,
  );

  const notify = useNotify();
  const [pendingDelete, setPendingDelete] = useState<BudgetExpense | null>(null);
  const [deleting, setDeleting] = useState(false);

  function openEdit(exp: BudgetExpense) {
    setEditingId(exp.id);
    setEditValues({ ...exp });
  }

  function closeEdit() {
    setEditingId(null);
    setEditValues({});
  }

  async function saveEdit(id: string) {
    setSaving(true);
    const res = await db
      .schema("budget")
      .from("expenses")
      .update({
        expense_name: editValues.expense_name,
        category: editValues.category,
        amount: Number(editValues.amount),
        payment_method: editValues.payment_method ?? null,
        expense_date: editValues.expense_date,
        notes: editValues.notes ?? null,
        tax_deductible: editValues.tax_deductible ?? false,
      })
      .eq("id", id);
    notify(dbResult(res), {
      success: `Expense saved · ${editValues.expense_name ?? ""}`,
      error: `Couldn't save · ${editValues.expense_name ?? ""}`,
      retry: () => saveEdit(id),
    });
    setSaving(false);
    setEditingId(null);
    onRefresh();
  }

  async function deleteExpense(id: string) {
    const exp = expenses.find((e) => e.id === id);
    setDeleting(true);
    const res = await db
      .schema("budget")
      .from("expenses")
      .update({ is_deleted: true })
      .eq("id", id);
    setDeleting(false);
    setPendingDelete(null);
    notify(dbResult(res), {
      success: `Expense deleted · ${exp?.expense_name ?? ""}`,
      error: `Couldn't delete · ${exp?.expense_name ?? ""}`,
      retry: () => deleteExpense(id),
    });
    onRefresh();
  }

  async function addExpense() {
    if (!newExp.expense_name.trim()) return;
    setSaving(true);
    const { data, error: insertError } = await db
      .schema("budget")
      .from("expenses")
      .insert({
        expense_name: newExp.expense_name,
        category: newExp.category,
        amount: Number(newExp.amount) || 0,
        payment_method: newExp.payment_method || null,
        expense_date: newExp.expense_date,
        notes: newExp.notes || null,
        tax_deductible: newExp.tax_deductible,
      })
      .select("id")
      .single();

    if (data?.id && newPendingReceipts.length > 0) {
      for (const file of newPendingReceipts) {
        const fd = new FormData();
        fd.append("expenseId", data.id);
        fd.append("file", file);
        await uploadExpenseReceipt(fd);
      }
    }

    notify(dbResult({ error: insertError }), {
      success: `Expense added · ${newExp.expense_name}`,
      error: `Couldn't add · ${newExp.expense_name}`,
      retry: addExpense,
    });
    setSaving(false);
    setShowAdd(false);
    setNewExp({
      expense_name: "",
      category: CATEGORIES[0],
      amount: "",
      payment_method: "",
      expense_date: austinDate(new Date()),
      notes: "",
      tax_deductible: false,
    });
    setNewPendingReceipts([]);
    setNewReceiptError(null);
    onRefresh();
  }

  const expenseColumns: DataColumn<BudgetExpense>[] = [
    {
      key: "name",
      label: "Expense Name",
      render: (exp) => (
        <span className="block truncate font-bold" title={exp.expense_name}>
          {exp.expense_name}
        </span>
      ),
    },
    { key: "category", label: "Category", width: "15%", render: (exp) => <span className="block truncate text-[var(--sf-soft)]">{exp.category ?? "—"}</span> },
    { key: "amount", label: "Amount", width: "11%", render: (exp) => <span className="font-extrabold tabular-nums">{fmt(Number(exp.amount))}</span> },
    { key: "method", label: "Payment Method", width: "13%", render: (exp) => <span className="block truncate text-[var(--sf-soft)]">{exp.payment_method ?? "—"}</span> },
    { key: "date", label: "Date", width: "11%", render: (exp) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{exp.expense_date}</span> },
    {
      key: "notes",
      label: "Notes",
      width: "14%",
      render: (exp) => (
        <span className="block truncate text-[var(--sf-soft)]" title={exp.notes ?? undefined}>
          {exp.notes ?? "—"}
        </span>
      ),
    },
    {
      key: "tax",
      label: "Tax Ded.",
      width: "8%",
      render: (exp) => (exp.tax_deductible ? <StatusPill tint="mint" size="xs">Yes</StatusPill> : <span className="text-[var(--sf-soft)]">No</span>),
    },
    {
      key: "actions",
      label: "Actions",
      width: "96px",
      render: (exp) => (
        <span className="flex items-center gap-1" data-row-stop>
          <IconButton label={`Edit ${exp.expense_name}`} onClick={() => openEdit(exp)}>
            <PencilIcon />
          </IconButton>
          <IconButton label={`Delete ${exp.expense_name}`} tone="coral" onClick={() => setPendingDelete(exp)}>
            <TrashIcon />
          </IconButton>
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div className="flex min-w-0 flex-wrap gap-3">
          <MonthPicker
            value={filterMonth}
            onChange={setFilterMonth}
            placeholder="Filter month"
          />
          <select
            style={{ ...inputStyle, width: "180px", maxWidth: "100%" }}
            aria-label="Filter category"
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <button type="button" className={btnSageSm} onClick={() => setShowAdd(true)}>
          + Add Expense
        </button>
      </div>

      <AdminSheet
        isOpen={showAdd}
        onClose={() => setShowAdd(false)}
        title="New Expense"
        icon="🧾"
        footer={
          <div className="flex gap-2">
            <button type="button" className={`${btnGhostSm} flex-1`} onClick={() => setShowAdd(false)}>
              Cancel
            </button>
            <button type="button" className={`${btnSheetPrimary} flex-[2]`} onClick={addExpense} disabled={saving}>
              {saving ? "Saving…" : "Save Expense"}
            </button>
          </div>
        }
      >
              <div>
                <div className="space-y-4">
                  {[
                    {
                      label: "Name",
                      key: "expense_name",
                      type: "text",
                      placeholder: "e.g. Zoho Mail",
                    },
                    {
                      label: "Amount ($)",
                      key: "amount",
                      type: "number",
                      placeholder: "0.00",
                    },
                    {
                      label: "Date",
                      key: "expense_date",
                      type: "date",
                      placeholder: "",
                    },
                    {
                      label: "Payment Method",
                      key: "payment_method",
                      type: "text",
                      placeholder: "Card / ACH / Check",
                    },
                    {
                      label: "Notes",
                      key: "notes",
                      type: "text",
                      placeholder: "Optional",
                    },
                  ].map(({ label, key, type, placeholder }) => (
                    <div key={key}>
                      <label
                        className="text-xs mb-1 block"
                        style={{ color: colors.textSecondary }}
                      >
                        {label}
                      </label>
                      {key === "expense_date" ? (
                        <DatePicker
                          value={
                            ((newExp as Record<string, unknown>)[
                              key
                            ] as string) ?? ""
                          }
                          onChange={(v) =>
                            setNewExp((p) => ({ ...p, [key]: v }))
                          }
                        />
                      ) : (
                        <input
                          style={inputStyle}
                          type={type}
                          placeholder={placeholder}
                          value={
                            (newExp as Record<string, unknown>)[key] as string
                          }
                          onChange={(e) =>
                            setNewExp((p) => ({ ...p, [key]: e.target.value }))
                          }
                        />
                      )}
                    </div>
                  ))}
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="new-tax-deductible"
                      checked={newExp.tax_deductible}
                      onChange={(e) =>
                        setNewExp((p) => ({
                          ...p,
                          tax_deductible: e.target.checked,
                        }))
                      }
                    />
                    <label
                      htmlFor="new-tax-deductible"
                      className="text-xs"
                      style={{ color: colors.textSecondary }}
                    >
                      Tax Deductible
                    </label>
                  </div>
                  <div>
                    <label
                      className="text-xs mb-1 block"
                      style={{ color: colors.textSecondary }}
                    >
                      Category
                    </label>
                    <select
                      style={inputStyle}
                      value={newExp.category}
                      onChange={(e) =>
                        setNewExp((p) => ({ ...p, category: e.target.value }))
                      }
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Receipts & Screenshots */}
                <div
                  style={{
                    borderTop: `1px solid ${colors.border}`,
                    paddingTop: 16,
                    marginTop: 4,
                  }}
                >
                  <p
                    className="text-xs font-semibold mb-3"
                    style={{
                      color: colors.textPrimary,
                      letterSpacing: "0.05em",
                      textTransform: "uppercase",
                    }}
                  >
                    Receipts &amp; Screenshots
                  </p>

                  {/* Queued file list */}
                  {newPendingReceipts.length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        marginBottom: 12,
                      }}
                    >
                      {newPendingReceipts.map((file, i) => (
                        <div
                          key={i}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "6px 10px",
                            background: colors.softCloud,
                            border: `1px solid ${colors.border}`,
                            borderRadius: radius.sm,
                          }}
                        >
                          <FileText
                            size={14}
                            style={{
                              color: colors.textSecondary,
                              flexShrink: 0,
                            }}
                          />
                          <span
                            className="text-xs"
                            style={{
                              color: colors.textPrimary,
                              flex: 1,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {file.name}
                          </span>
                          <button
                            onClick={() =>
                              setNewPendingReceipts((p) =>
                                p.filter((_, idx) => idx !== i),
                              )
                            }
                            style={{
                              background: "none",
                              border: "none",
                              cursor: "pointer",
                              padding: 2,
                              color: colors.textSecondary,
                              flexShrink: 0,
                            }}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Drop zone */}
                  {newPendingReceipts.length < MAX_RECEIPT_FILES && (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingNewReceipt(true);
                      }}
                      onDragLeave={() => setIsDraggingNewReceipt(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingNewReceipt(false);
                        const file = e.dataTransfer.files[0];
                        if (!file) return;
                        if (!ACCEPTED_TYPES.includes(file.type)) {
                          setNewReceiptError("File type not supported.");
                          return;
                        }
                        if (file.size > MAX_FILE_SIZE) {
                          setNewReceiptError("File exceeds 10 MB limit.");
                          return;
                        }
                        setNewReceiptError(null);
                        setNewPendingReceipts((p) => [...p, file]);
                      }}
                      onClick={() => newReceiptInputRef.current?.click()}
                      style={{
                        border: `2px dashed ${isDraggingNewReceipt ? colors.mistyForest : colors.border}`,
                        borderRadius: radius.sm,
                        padding: "16px 12px",
                        textAlign: "center",
                        cursor: "pointer",
                        background: isDraggingNewReceipt
                          ? colors.pastelSage + "30"
                          : colors.softCloud,
                        transition: "border-color 0.15s, background 0.15s",
                      }}
                    >
                      <Upload
                        size={18}
                        style={{
                          color: colors.textSecondary,
                          margin: "0 auto 6px",
                        }}
                      />
                      <p
                        className="text-xs"
                        style={{ color: colors.textSecondary }}
                      >
                        Drop a file or click to upload
                      </p>
                      <p
                        className="text-xs"
                        style={{
                          color: colors.textSecondary,
                          opacity: 0.6,
                          marginTop: 2,
                        }}
                      >
                        PDF, JPEG, PNG, WEBP, HEIC · max 10 MB
                      </p>
                    </div>
                  )}

                  <input
                    ref={newReceiptInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.heic"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (!ACCEPTED_TYPES.includes(file.type)) {
                        setNewReceiptError("File type not supported.");
                        return;
                      }
                      if (file.size > MAX_FILE_SIZE) {
                        setNewReceiptError("File exceeds 10 MB limit.");
                        return;
                      }
                      setNewReceiptError(null);
                      setNewPendingReceipts((p) => [...p, file]);
                      e.target.value = "";
                    }}
                  />

                  {newReceiptError && (
                    <p className="text-xs mt-2" style={{ color: "#ef4444" }}>
                      {newReceiptError}
                    </p>
                  )}
                </div>
              </div>

      </AdminSheet>

      <ExpenseSpendingBreakdown
        byCategory={byCat}
        total={total}
        monthLabel={
          filterMonth ? formatMonthLabel(filterMonth) : undefined
        }
        onCategorySelect={(cat) => setCategorySidebar(cat)}
      />

      <AdminSheet
        isOpen={categorySidebar !== null}
        onClose={() => setCategorySidebar(null)}
        title={categorySidebar ?? ""}
        icon={categorySidebar ? CATEGORY_EMOJI[categorySidebar] ?? "💰" : "💰"}
      >
        {categorySidebar && (
          <div className="flex flex-col min-h-0">
            <p
              className="text-sm mb-4"
              style={{ color: colors.textSecondary }}
            >
              {filterMonth
                ? formatMonthLabel(filterMonth)
                : "All months"}{" "}
              · {categorySidebarExpenses.length} expense
              {categorySidebarExpenses.length !== 1 ? "s" : ""} ·{" "}
              {fmt(categorySidebarTotal)}
            </p>
            {categorySidebarExpenses.length === 0 ? (
              <p
                className="text-sm text-center py-8"
                style={{ color: colors.textTertiary }}
              >
                No expenses in this filter.
              </p>
            ) : (
              <div
                className="-mx-2"
              >
                {categorySidebarExpenses.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => openExpenseFromCategorySidebar(exp)}
                    className="min-h-11 w-full rounded-2xl px-3 py-3 text-left transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <span
                          className="text-sm font-medium block truncate"
                          style={{ color: colors.textPrimary }}
                          title={exp.expense_name}
                        >
                          {exp.expense_name}
                        </span>
                        <span
                          className="text-xs mt-0.5 block"
                          style={{ color: colors.textTertiary }}
                        >
                          {exp.expense_date}
                          {exp.payment_method
                            ? ` · ${exp.payment_method}`
                            : ""}
                        </span>
                      </div>
                      <span
                        className="text-sm font-semibold flex-shrink-0"
                        style={{ color: colors.textPrimary }}
                      >
                        {fmt(Number(exp.amount))}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </AdminSheet>

      {/* View toggle */}
      <Segmented
        label="Expense view"
        options={[
          { value: "monthly", label: "Monthly" },
          { value: "daily", label: "Daily" },
          { value: "category", label: "By Category" },
          { value: "trend", label: "Trend" },
        ]}
        value={view}
        onChange={(v) => setView(v)}
      />

      {/* Monthly view */}
      {view === "monthly" &&
        (filtered.length === 0 ? (
          <EmptyState emoji="🧾" title="No expenses found." />
        ) : (
          <div className="flex flex-col gap-4">
            {months.map((monthKey) => {
              const monthExps = byMonth[monthKey];
              const monthTotal = monthExps
                .filter((e) => e.category !== "Savings")
                .reduce((s, e) => s + Number(e.amount), 0);
              const isCollapsed = collapsedMonths.has(monthKey);
              return (
                <section key={monthKey} className="flex flex-col gap-2" aria-label={formatMonthLabel(monthKey)}>
                  {/* Month header row */}
                  <button
                    type="button"
                    onClick={() => toggleMonth(monthKey)}
                    aria-expanded={!isCollapsed}
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[18px] bg-white px-4 text-left shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06] transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[var(--sf-soft)] transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
                        aria-hidden="true"
                      />
                      <span className="truncate text-sm font-extrabold">{formatMonthLabel(monthKey)}</span>
                      <span className="shrink-0 text-xs font-semibold text-[var(--sf-soft)]">
                        ({monthExps.length} expense
                        {monthExps.length !== 1 ? "s" : ""})
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-extrabold tabular-nums text-[var(--sf-coral-deep)]">{fmt(monthTotal)}</span>
                  </button>
                  {/* Expense rows */}
                  {!isCollapsed && (
                    <DataTable
                      caption={`Expenses · ${formatMonthLabel(monthKey)}`}
                      columns={expenseColumns}
                      rows={monthExps}
                      rowKey={(exp) => exp.id}
                      rowLabel={(exp) => `Edit ${exp.expense_name}`}
                      onRowClick={openEdit}
                      activeKey={editingId}
                      cardsBelow="lg"
                      renderCard={(exp) => (
                        <span className="flex min-w-0 flex-col gap-1.5">
                          <span className="flex min-w-0 items-start justify-between gap-3">
                            <span className="min-w-0">
                              <span className="block truncate text-[15px] font-extrabold">{exp.expense_name}</span>
                              <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">
                                {exp.category ?? "—"}
                                {exp.payment_method ? ` · ${exp.payment_method}` : ""}
                              </span>
                            </span>
                            <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{fmt(Number(exp.amount))}</span>
                          </span>
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
                            <span>{exp.expense_date}</span>
                            {exp.tax_deductible ? <StatusPill tint="mint" size="xs">Tax Ded.</StatusPill> : null}
                            {exp.notes ? <span className="min-w-0 truncate">{exp.notes}</span> : null}
                          </span>
                        </span>
                      )}
                    />
                  )}
                </section>
              );
            })}
            <div className="flex items-center justify-between gap-3 rounded-[22px] bg-[var(--sf-coral)]/15 px-5 py-4">
              <span className="text-sm font-extrabold">Total</span>
              <span className="sf-display text-xl tabular-nums text-[var(--sf-coral-deep)]">{fmt(total)}</span>
            </div>
          </div>
        ))}

      {/* Daily view */}
      {view === "daily" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {!filterMonth ? (
            <div style={{ ...cardStyle, padding: "24px" }}>
              <p
                className="text-sm text-center py-8"
                style={{ color: colors.textTertiary }}
              >
                Select a month above to view daily expenses.
              </p>
            </div>
          ) : daysInView.length === 0 ? (
            <div style={{ ...cardStyle, padding: "24px" }}>
              <p
                className="text-sm text-center py-8"
                style={{ color: colors.textTertiary }}
              >
                No days to show yet for this month.
              </p>
            </div>
          ) : (
            <>
              {/* Calendar grid picker */}
              {(() => {
                const [y, m] = filterMonth!.split("-").map(Number);
                // day-of-week the 1st falls on (0=Sun)
                const firstDow = new Date(y, m - 1, 1).getDay();
                const daysInMonth = new Date(y, m, 0).getDate();
                const DOW_LABELS = [
                  "Sun",
                  "Mon",
                  "Tue",
                  "Wed",
                  "Thu",
                  "Fri",
                  "Sat",
                ];

                // build cells: leading nulls + day numbers
                const cells: (number | null)[] = [
                  ...Array(firstDow).fill(null),
                  ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
                ];
                // pad to full weeks
                while (cells.length % 7 !== 0) cells.push(null);

                return (
                  <div style={{ ...cardStyle, padding: "16px 20px" }}>
                    {/* "All" link */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: 12,
                      }}
                    >
                      <p
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: colors.textSecondary,
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                        }}
                      >
                        {new Date(y, m - 1, 1).toLocaleString("default", {
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                      <button
                        onClick={() => setSelectedDay(null)}
                        style={{
                          fontSize: 12,
                          fontWeight: selectedDay === null ? 700 : 400,
                          color:
                            selectedDay === null
                              ? colors.mistyForest
                              : colors.textSecondary,
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        {selectedDay === null
                          ? `All (${filtered.length})`
                          : "Show all"}
                      </button>
                    </div>

                    {/* DOW header */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(7, 1fr)",
                        gap: 4,
                        marginBottom: 4,
                      }}
                    >
                      {DOW_LABELS.map((d) => (
                        <div
                          key={d}
                          style={{
                            textAlign: "center",
                            fontSize: 10,
                            fontWeight: 600,
                            color: colors.textSecondary,
                            textTransform: "uppercase",
                            letterSpacing: "0.04em",
                            padding: "2px 0",
                          }}
                        >
                          {d}
                        </div>
                      ))}
                    </div>

                    {/* Day cells */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(7, 1fr)",
                        gap: 4,
                      }}
                    >
                      {cells.map((dayNum, idx) => {
                        if (dayNum === null) {
                          return <div key={`empty-${idx}`} />;
                        }
                        const dayKey = `${filterMonth}-${String(dayNum).padStart(2, "0")}`;
                        const isFuture = dayKey > todayStr;
                        const isToday = dayKey === todayStr;
                        const isSelected = selectedDay === dayKey;
                        const dayExps = byDay[dayKey] ?? [];
                        const hasExpenses = dayExps.length > 0;

                        return (
                          <button
                            key={dayKey}
                            disabled={isFuture}
                            onClick={() =>
                              setSelectedDay(isSelected ? null : dayKey)
                            }
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              justifyContent: "center",
                              padding: "6px 4px",
                              borderRadius: radius.md,
                              border: `1px solid ${isSelected ? colors.mistyForest : isToday ? colors.mistyForest + "50" : colors.border}`,
                              backgroundColor: isSelected
                                ? colors.mistyForest
                                : isToday
                                  ? colors.mistyForest + "10"
                                  : "transparent",
                              cursor: isFuture ? "default" : "pointer",
                              opacity: isFuture ? 0.3 : 1,
                              transition: "all 0.15s",
                              minHeight: 52,
                              gap: 2,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 14,
                                fontWeight: 700,
                                lineHeight: 1,
                                color: isSelected
                                  ? "white"
                                  : isToday
                                    ? colors.mistyForest
                                    : colors.textPrimary,
                              }}
                            >
                              {dayNum}
                            </span>
                            {hasExpenses ? (
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 600,
                                  backgroundColor: isSelected
                                    ? "rgba(255,255,255,0.25)"
                                    : colors.warmLinen,
                                  color: isSelected
                                    ? "white"
                                    : colors.textSecondary,
                                  borderRadius: 8,
                                  padding: "1px 5px",
                                  lineHeight: 1.5,
                                  marginTop: 2,
                                }}
                              >
                                {dayExps.length}
                              </span>
                            ) : (
                              <span
                                style={{
                                  fontSize: 10,
                                  lineHeight: 1.5,
                                  color: "transparent",
                                  marginTop: 2,
                                }}
                              >
                                ·
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Expense cards — filtered to selectedDay or all */}
              {(() => {
                const visibleDays = selectedDay ? [selectedDay] : daysInView;
                return visibleDays.map((dayKey) => {
                  const dayExps = byDay[dayKey] ?? [];
                  if (dayExps.length === 0) return null;
                  const dayTotal = dayExps.reduce(
                    (s, e) => s + Number(e.amount),
                    0,
                  );
                  const isToday = dayKey === todayStr;
                  const dateObj = new Date(dayKey + "T00:00:00");
                  const weekday = dateObj.toLocaleDateString("default", {
                    weekday: "long",
                  });
                  const dateLabel = dateObj.toLocaleDateString("default", {
                    month: "long",
                    day: "numeric",
                  });
                  return (
                    <div
                      key={dayKey}
                      style={{ ...cardStyle, overflow: "hidden" }}
                    >
                      {/* Day header */}
                      <div
                        style={{
                          padding: "12px 20px",
                          backgroundColor: isToday
                            ? colors.mistyForest
                            : "#F6F1E8",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                          }}
                        >
                          <div
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: radius.md,
                              backgroundColor: isToday
                                ? "rgba(255,255,255,0.2)"
                                : colors.border,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 14,
                                fontWeight: 700,
                                lineHeight: 1,
                                color: isToday ? "white" : colors.textPrimary,
                              }}
                            >
                              {dateObj.getDate()}
                            </span>
                          </div>
                          <div>
                            <p
                              style={{
                                fontSize: 13,
                                fontWeight: 700,
                                color: isToday ? "white" : colors.textPrimary,
                                lineHeight: 1.2,
                              }}
                            >
                              {weekday}
                              {isToday && (
                                <span
                                  style={{
                                    marginLeft: 6,
                                    fontSize: 10,
                                    fontWeight: 500,
                                    backgroundColor: "rgba(255,255,255,0.25)",
                                    borderRadius: 4,
                                    padding: "1px 5px",
                                  }}
                                >
                                  Today
                                </span>
                              )}
                            </p>
                            <p
                              style={{
                                fontSize: 11,
                                color: isToday
                                  ? "rgba(255,255,255,0.75)"
                                  : colors.textSecondary,
                                marginTop: 1,
                              }}
                            >
                              {dateLabel} · {dayExps.length} expense
                              {dayExps.length !== 1 ? "s" : ""}
                            </p>
                          </div>
                        </div>
                        <span
                          style={{
                            fontSize: 14,
                            fontWeight: 700,
                            color: isToday ? "white" : colors.error,
                          }}
                        >
                          {fmt(dayTotal)}
                        </span>
                      </div>

                      {/* Expense items */}
                      <div style={{ padding: "8px 0" }}>
                        {dayExps.map((exp, i) => (
                          <div
                            key={exp.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              padding: "10px 20px",
                              borderBottom:
                                i < dayExps.length - 1
                                  ? `1px solid ${colors.border}`
                                  : "none",
                              cursor: "pointer",
                              transition: "background 0.1s",
                            }}
                            onMouseEnter={(e) => {
                              (
                                e.currentTarget as HTMLDivElement
                              ).style.backgroundColor = colors.warmLinen;
                            }}
                            onMouseLeave={(e) => {
                              (
                                e.currentTarget as HTMLDivElement
                              ).style.backgroundColor = "transparent";
                            }}
                            onClick={() => {
                              setEditingId(exp.id);
                              setEditValues({ ...exp });
                            }}
                          >
                            <div
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                backgroundColor:
                                  SLICE_COLORS[
                                    CATEGORIES.indexOf(exp.category) %
                                      SLICE_COLORS.length
                                  ] ?? colors.textSecondary,
                                flexShrink: 0,
                                marginRight: 12,
                              }}
                            />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p
                                style={{
                                  fontSize: 13,
                                  fontWeight: 600,
                                  color: colors.textPrimary,
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {exp.expense_name}
                              </p>
                              <p
                                style={{
                                  fontSize: 11,
                                  color: colors.textSecondary,
                                  marginTop: 1,
                                }}
                              >
                                {exp.category ?? "Uncategorized"}
                                {exp.payment_method
                                  ? ` · ${exp.payment_method}`
                                  : ""}
                                {exp.tax_deductible ? " · Tax ded." : ""}
                              </p>
                            </div>
                            {exp.notes && (
                              <p
                                className="hidden sm:block"
                                style={{
                                  fontSize: 11,
                                  color: colors.textTertiary,
                                  marginLeft: 12,
                                  maxWidth: 140,
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  flexShrink: 0,
                                }}
                                title={exp.notes}
                              >
                                {exp.notes}
                              </p>
                            )}
                            <span
                              style={{
                                fontSize: 13,
                                fontWeight: 700,
                                color: colors.error,
                                marginLeft: 16,
                                flexShrink: 0,
                              }}
                            >
                              {fmt(Number(exp.amount))}
                            </span>
                            <div
                              className="flex gap-1 items-center"
                              style={{ marginLeft: 12, flexShrink: 0 }}
                              onClick={(ev) => ev.stopPropagation()}
                            >
                              <IconButton
                                label={`Edit ${exp.expense_name}`}
                                onClick={() => openEdit(exp)}
                              >
                                <PencilIcon />
                              </IconButton>
                              <IconButton
                                label={`Delete ${exp.expense_name}`}
                                tone="coral"
                                onClick={() => setPendingDelete(exp)}
                              >
                                <TrashIcon />
                              </IconButton>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                });
              })()}

              {/* Total bar */}
              <div
                style={{
                  ...cardStyle,
                  padding: "14px 20px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  backgroundColor: "#F6F1E8",
                }}
              >
                <span
                  className="text-sm font-bold"
                  style={{ color: colors.textPrimary }}
                >
                  {selectedDay
                    ? `${new Date(selectedDay + "T00:00:00").toLocaleDateString("default", { month: "long", day: "numeric" })} total`
                    : `Month total`}{" "}
                  (
                  {(selectedDay ? (byDay[selectedDay] ?? []) : filtered).length}{" "}
                  expense
                  {(selectedDay ? (byDay[selectedDay] ?? []) : filtered)
                    .length !== 1
                    ? "s"
                    : ""}
                  )
                </span>
                <span
                  className="text-sm font-bold"
                  style={{ color: colors.error }}
                >
                  {fmt(
                    selectedDay
                      ? (byDay[selectedDay] ?? []).reduce(
                          (s, e) => s + Number(e.amount),
                          0,
                        )
                      : total,
                  )}
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Monthly view — Spend vs. Budget by Category */}
      {view === "monthly" && (
        <div style={{ ...cardStyle, padding: "24px" }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p
                className="text-sm font-semibold"
                style={{ color: colors.textPrimary }}
              >
                Spend vs. Budget by Category
              </p>
              {filterMonth && (
                <p
                  className="text-xs mt-0.5"
                  style={{ color: colors.textSecondary }}
                >
                  {new Date(
                    Number(filterMonth.slice(0, 4)),
                    Number(filterMonth.slice(5, 7)) - 1,
                  ).toLocaleString("default", {
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              )}
            </div>
          </div>
          {!filterMonth ? (
            <p className="text-sm" style={{ color: colors.textSecondary }}>
              Select a month above to compare spending against your monthly
              budget.
            </p>
          ) : budgetRows.length === 0 ? (
            <p className="text-sm" style={{ color: colors.textSecondary }}>
              No expenses recorded for this month.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "13px",
                }}
              >
                <thead>
                  <tr style={{ borderBottom: `1px solid ${colors.border}` }}>
                    {["Category", "Budgeted", "Spent", "Variance", "Usage"].map(
                      (h) => (
                        <th
                          key={h}
                          className="text-left py-2 px-3"
                          style={{
                            color: colors.textSecondary,
                            fontWeight: 600,
                            fontSize: "11px",
                            textTransform: "uppercase",
                            letterSpacing: "0.05em",
                          }}
                        >
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {budgetRows.map((row) => {
                    const isSavings = row.cat === "Savings";
                    const displayOver = isSavings ? !row.over : row.over;
                    return (
                    <tr
                      key={row.cat}
                      style={{ borderBottom: `1px solid ${colors.border}` }}
                    >
                      <td
                        className="py-3 px-3"
                        style={{ color: colors.textPrimary }}
                      >
                        <div className="flex items-center gap-2">
                          <div
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: "50%",
                              backgroundColor: row.color,
                              flexShrink: 0,
                            }}
                          />
                          {row.cat}
                        </div>
                      </td>
                      <td
                        className="py-3 px-3"
                        style={{ color: colors.textSecondary }}
                      >
                        {row.planned > 0 ? fmt(row.planned) : "—"}
                      </td>
                      <td
                        className="py-3 px-3"
                        style={{ color: colors.textSecondary }}
                      >
                        {fmt(row.actual)}
                      </td>
                      <td
                        className="py-3 px-3"
                        style={{
                          color:
                            row.planned === 0
                              ? colors.textTertiary
                              : displayOver
                                ? colors.error
                                : colors.success,
                          fontWeight: 600,
                        }}
                      >
                        {row.planned === 0
                          ? "—"
                          : (displayOver ? "-" : "+") +
                            fmt(Math.abs(row.variance))}
                      </td>
                      <td className="py-3 px-3" style={{ minWidth: "140px" }}>
                        {row.pct === null ? (
                          <span
                            style={{
                              color: colors.textTertiary,
                              fontSize: "12px",
                            }}
                          >
                            —
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div
                              style={{
                                flex: 1,
                                height: "6px",
                                borderRadius: "99px",
                                backgroundColor: colors.warmLinen,
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  width: `${Math.min(row.pct, 1) * 100}%`,
                                  height: "100%",
                                  borderRadius: "99px",
                                  backgroundColor: displayOver
                                    ? colors.error
                                    : colors.mistyForest,
                                  transition: "width 0.4s ease",
                                }}
                              />
                            </div>
                            <span
                              style={{
                                color: displayOver
                                  ? colors.error
                                  : colors.textSecondary,
                                fontSize: "12px",
                                minWidth: "38px",
                                textAlign: "right",
                              }}
                            >
                              {(row.pct * 100).toFixed(0)}%
                            </span>
                          </div>
                        )}
                      </td>
                    </tr>
                  ); })}
                </tbody>
                <tfoot>
                  <tr style={{ backgroundColor: colors.warmLinen }}>
                    <td
                      className="py-3 px-3 font-bold"
                      style={{ color: colors.textPrimary }}
                    >
                      Total
                    </td>
                    <td
                      className="py-3 px-3 font-bold"
                      style={{ color: colors.textPrimary }}
                    >
                      {totalBudgetPlanned > 0 ? fmt(totalBudgetPlanned) : "—"}
                    </td>
                    <td
                      className="py-3 px-3 font-bold"
                      style={{ color: colors.textPrimary }}
                    >
                      {fmt(totalBudgetActual)}
                    </td>
                    <td
                      className="py-3 px-3 font-bold"
                      style={{
                        color:
                          totalBudgetVariance < 0
                            ? colors.error
                            : colors.success,
                      }}
                    >
                      {totalBudgetPlanned === 0
                        ? "—"
                        : (totalBudgetVariance < 0 ? "-" : "+") +
                          fmt(Math.abs(totalBudgetVariance))}
                    </td>
                    <td className="py-3 px-3">
                      {totalBudgetPlanned > 0 && (
                        <div className="flex items-center gap-2">
                          <div
                            style={{
                              flex: 1,
                              height: "6px",
                              borderRadius: "99px",
                              backgroundColor: colors.border,
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                width: `${Math.min(totalBudgetPlanned > 0 ? totalBudgetActual / totalBudgetPlanned : 0, 1) * 100}%`,
                                height: "100%",
                                borderRadius: "99px",
                                backgroundColor:
                                  totalBudgetActual > totalBudgetPlanned
                                    ? colors.error
                                    : colors.mistyForest,
                              }}
                            />
                          </div>
                          <span
                            style={{
                              color: colors.textSecondary,
                              fontSize: "12px",
                              minWidth: "38px",
                              textAlign: "right",
                            }}
                          >
                            {(totalBudgetPlanned > 0
                              ? (totalBudgetActual / totalBudgetPlanned) * 100
                              : 0
                            ).toFixed(0)}
                            %
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* By Category view */}
      {view === "category" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.length === 0 ? (
            <div style={{ ...cardStyle, padding: "24px" }}>
              <p
                className="text-sm text-center py-8"
                style={{ color: colors.textTertiary }}
              >
                No expenses found.
              </p>
            </div>
          ) : (
            months.map((monthKey) => {
              const monthExps = byMonth[monthKey];
              const monthTotal = monthExps
                .filter((e) => e.category !== "Savings")
                .reduce((s, e) => s + Number(e.amount), 0);
              const isCatCollapsed = collapsedCatMonths.has(monthKey);

              const byCatMonth = monthExps.reduce<Record<string, number>>(
                (acc, e) => {
                  const cat = e.category ?? "Uncategorized";
                  acc[cat] = (acc[cat] ?? 0) + Number(e.amount);
                  return acc;
                },
                {},
              );

              const monthBudgetRows = Object.entries(byCatMonth)
                .sort(([, a], [, b]) => b - a)
                .map(([cat, actual], i) => {
                  const planned = plannedByCat[cat] ?? 0;
                  const variance = planned - actual;
                  const pct = planned > 0 ? actual / planned : null;
                  const over = planned > 0 && actual > planned;
                  return {
                    cat,
                    actual,
                    planned,
                    variance,
                    pct,
                    over,
                    color: SLICE_COLORS[i % SLICE_COLORS.length],
                  };
                });

              const monthBudgetPlanned = monthBudgetRows.reduce(
                (s, r) => s + r.planned,
                0,
              );
              const monthBudgetActual = monthBudgetRows.reduce(
                (s, r) => s + r.actual,
                0,
              );
              const monthBudgetVariance =
                monthBudgetPlanned - monthBudgetActual;

              return (
                <div
                  key={monthKey}
                  style={{ ...cardStyle, overflow: "hidden" }}
                >
                  {/* Month header */}
                  <div
                    style={{
                      padding: "12px 20px",
                      backgroundColor: "#F6F1E8",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                    onClick={() => toggleCatMonth(monthKey)}
                  >
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      <span
                        style={{
                          fontSize: "12px",
                          color: colors.textSecondary,
                          transform: isCatCollapsed
                            ? "rotate(-90deg)"
                            : "rotate(0deg)",
                          display: "inline-block",
                          transition: "transform 0.2s",
                        }}
                      >
                        ▾
                      </span>
                      <span
                        className="text-sm font-bold"
                        style={{ color: colors.textPrimary }}
                      >
                        {formatMonthLabel(monthKey)}
                      </span>
                      <span
                        className="text-xs"
                        style={{ color: colors.textSecondary }}
                      >
                        ({monthExps.length} expense
                        {monthExps.length !== 1 ? "s" : ""})
                      </span>
                    </div>
                    <span
                      className="text-sm font-bold"
                      style={{ color: colors.error }}
                    >
                      {fmt(monthTotal)}
                    </span>
                  </div>

                  {/* Expanded content */}
                  {!isCatCollapsed && (
                    <div style={{ padding: "24px" }}>
                      <div className="flex flex-col md:flex-row gap-8 items-start">
                        {/* Donut SVG */}
                        <div style={{ flexShrink: 0 }}>
                          <svg width={220} height={220}>
                            {(() => {
                              const cx = 110,
                                cy = 110;
                              const catEntries = Object.entries(
                                byCatMonth,
                              ).sort(([, a], [, b]) => b - a);
                              let cumulative = 0;
                              const slices = catEntries.map(([cat, val], i) => {
                                const pct =
                                  monthTotal > 0 ? val / monthTotal : 0;
                                const dashLen = pct * CIRC;
                                const offset = CIRC - cumulative - CIRC / 4;
                                cumulative += dashLen;
                                return {
                                  cat,
                                  val,
                                  pct,
                                  dashLen,
                                  offset,
                                  color: SLICE_COLORS[i % SLICE_COLORS.length],
                                };
                              });
                              return (
                                <>
                                  <circle
                                    cx={cx}
                                    cy={cy}
                                    r={RADIUS}
                                    fill="none"
                                    stroke={colors.warmLinen}
                                    strokeWidth={30}
                                  />
                                  {slices.map((slice, i) => (
                                    <motion.circle
                                      key={slice.cat}
                                      cx={cx}
                                      cy={cy}
                                      r={RADIUS}
                                      fill="none"
                                      stroke={slice.color}
                                      strokeWidth={30}
                                      strokeDasharray={`${slice.dashLen} ${CIRC}`}
                                      strokeDashoffset={slice.offset}
                                      initial={{
                                        strokeDasharray: `0 ${CIRC}`,
                                      }}
                                      animate={{
                                        strokeDasharray: `${slice.dashLen} ${CIRC}`,
                                      }}
                                      transition={{
                                        duration: 0.6,
                                        delay: i * 0.08,
                                        ease: "easeOut" as const,
                                      }}
                                    />
                                  ))}
                                  <circle cx={cx} cy={cy} r={50} fill="white" />
                                  <text
                                    x={cx}
                                    y={cy - 6}
                                    textAnchor="middle"
                                    fontSize="13"
                                    fontWeight="700"
                                    fill={colors.textPrimary}
                                  >
                                    {fmt(monthTotal)}
                                  </text>
                                  <text
                                    x={cx}
                                    y={cy + 12}
                                    textAnchor="middle"
                                    fontSize="10"
                                    fill={colors.textSecondary}
                                  >
                                    total expenses
                                  </text>
                                </>
                              );
                            })()}
                          </svg>
                        </div>

                        {/* Category list */}
                        <div
                          className="flex-1 space-y-3"
                          style={{ minWidth: 0 }}
                        >
                          {Object.entries(byCatMonth)
                            .sort(([, a], [, b]) => b - a)
                            .map(([cat, val], i) => {
                              const pct = monthTotal > 0 ? val / monthTotal : 0;
                              const color =
                                SLICE_COLORS[i % SLICE_COLORS.length];
                              return (
                                <div key={cat} className="space-y-1">
                                  <div className="flex items-center gap-3">
                                    <div
                                      style={{
                                        width: 10,
                                        height: 10,
                                        borderRadius: "50%",
                                        backgroundColor: color,
                                        flexShrink: 0,
                                      }}
                                    />
                                    <span
                                      className="text-sm flex-1"
                                      style={{ color: colors.textSecondary }}
                                    >
                                      {cat}
                                    </span>
                                    <span
                                      className="text-sm font-medium"
                                      style={{ color: colors.textPrimary }}
                                    >
                                      {fmt(val)}
                                    </span>
                                    <span
                                      className="text-xs"
                                      style={{
                                        color: colors.textTertiary,
                                        minWidth: 40,
                                        textAlign: "right",
                                      }}
                                    >
                                      {(pct * 100).toFixed(1)}%
                                    </span>
                                  </div>
                                  <div
                                    style={{
                                      height: 4,
                                      borderRadius: 99,
                                      backgroundColor: colors.warmLinen,
                                      overflow: "hidden",
                                      marginLeft: 22,
                                    }}
                                  >
                                    <motion.div
                                      initial={{ width: 0 }}
                                      animate={{ width: `${pct * 100}%` }}
                                      transition={{
                                        duration: 0.5,
                                        ease: "easeOut" as const,
                                      }}
                                      style={{
                                        height: "100%",
                                        borderRadius: 99,
                                        backgroundColor: color,
                                      }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>

                      {/* vs. Monthly Budget table */}
                      {monthBudgetRows.length > 0 && (
                        <>
                          <hr
                            style={{
                              margin: "24px 0",
                              borderColor: colors.border,
                            }}
                          />
                          <p
                            className="text-sm font-semibold mb-4"
                            style={{ color: colors.textPrimary }}
                          >
                            vs. Monthly Budget
                          </p>
                          <div style={{ overflowX: "auto" }}>
                            <table
                              style={{
                                width: "100%",
                                borderCollapse: "collapse",
                                fontSize: "13px",
                              }}
                            >
                              <thead>
                                <tr
                                  style={{
                                    borderBottom: `1px solid ${colors.border}`,
                                  }}
                                >
                                  {[
                                    "Category",
                                    "Budgeted",
                                    "Spent",
                                    "Variance",
                                    "Usage",
                                  ].map((h) => (
                                    <th
                                      key={h}
                                      className="text-left py-2 px-3"
                                      style={{
                                        color: colors.textSecondary,
                                        fontWeight: 600,
                                        fontSize: "11px",
                                        textTransform: "uppercase",
                                        letterSpacing: "0.05em",
                                      }}
                                    >
                                      {h}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {monthBudgetRows.map((row) => (
                                  <tr
                                    key={row.cat}
                                    style={{
                                      borderBottom: `1px solid ${colors.border}`,
                                    }}
                                  >
                                    <td
                                      className="py-3 px-3"
                                      style={{ color: colors.textPrimary }}
                                    >
                                      <div className="flex items-center gap-2">
                                        <div
                                          style={{
                                            width: 8,
                                            height: 8,
                                            borderRadius: "50%",
                                            backgroundColor: row.color,
                                            flexShrink: 0,
                                          }}
                                        />
                                        {row.cat}
                                      </div>
                                    </td>
                                    <td
                                      className="py-3 px-3"
                                      style={{ color: colors.textSecondary }}
                                    >
                                      {row.planned > 0 ? fmt(row.planned) : "—"}
                                    </td>
                                    <td
                                      className="py-3 px-3"
                                      style={{ color: colors.textSecondary }}
                                    >
                                      {fmt(row.actual)}
                                    </td>
                                    <td
                                      className="py-3 px-3"
                                      style={{
                                        color:
                                          row.planned === 0
                                            ? colors.textTertiary
                                            : row.over
                                              ? colors.error
                                              : colors.success,
                                        fontWeight: 600,
                                      }}
                                    >
                                      {row.planned === 0
                                        ? "—"
                                        : (row.over ? "-" : "+") +
                                          fmt(Math.abs(row.variance))}
                                    </td>
                                    <td
                                      className="py-3 px-3"
                                      style={{ minWidth: "140px" }}
                                    >
                                      {row.pct === null ? (
                                        <span
                                          style={{
                                            color: colors.textTertiary,
                                            fontSize: "12px",
                                          }}
                                        >
                                          —
                                        </span>
                                      ) : (
                                        <div className="flex items-center gap-2">
                                          <div
                                            style={{
                                              flex: 1,
                                              height: "6px",
                                              borderRadius: "99px",
                                              backgroundColor: colors.warmLinen,
                                              overflow: "hidden",
                                            }}
                                          >
                                            <div
                                              style={{
                                                width: `${Math.min(row.pct, 1) * 100}%`,
                                                height: "100%",
                                                borderRadius: "99px",
                                                backgroundColor: row.over
                                                  ? colors.error
                                                  : colors.mistyForest,
                                                transition: "width 0.4s ease",
                                              }}
                                            />
                                          </div>
                                          <span
                                            style={{
                                              color: row.over
                                                ? colors.error
                                                : colors.textSecondary,
                                              fontSize: "12px",
                                              minWidth: "38px",
                                              textAlign: "right",
                                            }}
                                          >
                                            {(row.pct * 100).toFixed(0)}%
                                          </span>
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                              <tfoot>
                                <tr
                                  style={{ backgroundColor: colors.warmLinen }}
                                >
                                  <td
                                    className="py-3 px-3 font-bold"
                                    style={{ color: colors.textPrimary }}
                                  >
                                    Total
                                  </td>
                                  <td
                                    className="py-3 px-3 font-bold"
                                    style={{ color: colors.textPrimary }}
                                  >
                                    {monthBudgetPlanned > 0
                                      ? fmt(monthBudgetPlanned)
                                      : "—"}
                                  </td>
                                  <td
                                    className="py-3 px-3 font-bold"
                                    style={{ color: colors.textPrimary }}
                                  >
                                    {fmt(monthBudgetActual)}
                                  </td>
                                  <td
                                    className="py-3 px-3 font-bold"
                                    style={{
                                      color:
                                        monthBudgetVariance < 0
                                          ? colors.error
                                          : colors.success,
                                    }}
                                  >
                                    {monthBudgetPlanned === 0
                                      ? "—"
                                      : (monthBudgetVariance < 0 ? "-" : "+") +
                                        fmt(Math.abs(monthBudgetVariance))}
                                  </td>
                                  <td className="py-3 px-3">
                                    {monthBudgetPlanned > 0 && (
                                      <div className="flex items-center gap-2">
                                        <div
                                          style={{
                                            flex: 1,
                                            height: "6px",
                                            borderRadius: "99px",
                                            backgroundColor: colors.border,
                                            overflow: "hidden",
                                          }}
                                        >
                                          <div
                                            style={{
                                              width: `${Math.min(monthBudgetPlanned > 0 ? monthBudgetActual / monthBudgetPlanned : 0, 1) * 100}%`,
                                              height: "100%",
                                              borderRadius: "99px",
                                              backgroundColor:
                                                monthBudgetActual >
                                                monthBudgetPlanned
                                                  ? colors.error
                                                  : colors.mistyForest,
                                            }}
                                          />
                                        </div>
                                        <span
                                          style={{
                                            color: colors.textSecondary,
                                            fontSize: "12px",
                                            minWidth: "38px",
                                            textAlign: "right",
                                          }}
                                        >
                                          {(monthBudgetPlanned > 0
                                            ? (monthBudgetActual /
                                                monthBudgetPlanned) *
                                              100
                                            : 0
                                          ).toFixed(0)}
                                          %
                                        </span>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Trend view */}
      {view === "trend" && (
        <div style={{ ...cardStyle, padding: "24px" }}>
          <p
            className="text-sm font-semibold mb-6"
            style={{ color: colors.textPrimary }}
          >
            Monthly Spend Trend
          </p>
          {trendMonths.length === 0 ? (
            <p
              className="text-sm text-center py-8"
              style={{ color: colors.textTertiary }}
            >
              No expenses found.
            </p>
          ) : (
            <div className="space-y-4">
              {trendMonths.map((monthKey) => {
                const monthTotal = trendByMonth[monthKey].reduce(
                  (s, e) => s + Number(e.amount),
                  0,
                );
                const pct = monthTotal / maxMonthTotal;
                return (
                  <div
                    key={monthKey}
                    style={{ display: "flex", alignItems: "center", gap: 12 }}
                  >
                    <span
                      className="text-sm"
                      style={{
                        color: colors.textSecondary,
                        minWidth: 110,
                        flexShrink: 0,
                      }}
                    >
                      {formatMonthLabel(monthKey)}
                    </span>
                    <div
                      style={{
                        flex: 1,
                        height: 28,
                        backgroundColor: colors.warmLinen,
                        borderRadius: radius.sm,
                        overflow: "hidden",
                      }}
                    >
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct * 100}%` }}
                        transition={{ duration: 0.5, ease: "easeOut" as const }}
                        style={{
                          height: "100%",
                          backgroundColor: colors.mistyForest,
                          borderRadius: radius.sm,
                        }}
                      />
                    </div>
                    <span
                      className="text-sm font-medium"
                      style={{
                        color: colors.textPrimary,
                        minWidth: 80,
                        textAlign: "right",
                        flexShrink: 0,
                      }}
                    >
                      {fmt(monthTotal)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <AdminSheet
        isOpen={editingId !== null}
        onClose={closeEdit}
        title="Edit Expense"
        icon="🧾"
        note={editValues.expense_name ?? undefined}
        footer={
          <div className="flex gap-2">
            <button type="button" className={`${btnGhostSm} flex-1`} onClick={closeEdit}>
              Cancel
            </button>
            <button type="button" className={`${btnSheetPrimary} flex-[2]`} disabled={saving} onClick={() => saveEdit(editingId!)}>
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label
              className="text-xs mb-1 block"
              style={{ color: colors.textSecondary }}
            >
              Category
            </label>
            <select
              style={inputStyle}
              value={editValues.category ?? ""}
              onChange={(e) =>
                setEditValues((v) => ({ ...v, category: e.target.value }))
              }
            >
              {Array.from(
                new Set([
                  ...(editValues.category &&
                  !CATEGORIES.includes(editValues.category)
                    ? [editValues.category]
                    : []),
                  ...CATEGORIES,
                ]),
              ).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label
              className="text-xs mb-1 block"
              style={{ color: colors.textSecondary }}
            >
              Expense Name
            </label>
            <input
              style={inputStyle}
              value={editValues.expense_name ?? ""}
              onChange={(e) =>
                setEditValues((v) => ({ ...v, expense_name: e.target.value }))
              }
            />
          </div>
          <div>
            <label
              className="text-xs mb-1 block"
              style={{ color: colors.textSecondary }}
            >
              Amount ($)
            </label>
            <input
              style={inputStyle}
              type="number"
              value={editValues.amount ?? ""}
              onChange={(e) =>
                setEditValues((v) => ({ ...v, amount: Number(e.target.value) }))
              }
            />
          </div>
          <div>
            <label
              className="text-xs mb-1 block"
              style={{ color: colors.textSecondary }}
            >
              Date
            </label>
            <DatePicker
              value={editValues.expense_date ?? ""}
              onChange={(v) =>
                setEditValues((prev) => ({ ...prev, expense_date: v }))
              }
            />
          </div>
          <div>
            <label
              className="text-xs mb-1 block"
              style={{ color: colors.textSecondary }}
            >
              Payment Method
            </label>
            <input
              style={inputStyle}
              value={editValues.payment_method ?? ""}
              onChange={(e) =>
                setEditValues((v) => ({ ...v, payment_method: e.target.value }))
              }
            />
          </div>
          <div>
            <label
              className="text-xs mb-1 block"
              style={{ color: colors.textSecondary }}
            >
              Notes
            </label>
            <input
              style={inputStyle}
              value={editValues.notes ?? ""}
              onChange={(e) =>
                setEditValues((v) => ({ ...v, notes: e.target.value }))
              }
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="edit-tax-deductible"
              checked={editValues.tax_deductible ?? false}
              onChange={(e) =>
                setEditValues((v) => ({
                  ...v,
                  tax_deductible: e.target.checked,
                }))
              }
            />
            <label
              htmlFor="edit-tax-deductible"
              className="text-xs"
              style={{ color: colors.textSecondary }}
            >
              Tax Deductible
            </label>
          </div>

          {/* Receipts & Screenshots */}
          <div
            style={{
              borderTop: `1px solid ${colors.border}`,
              paddingTop: 16,
              marginTop: 8,
            }}
          >
            <p
              className="text-xs font-semibold mb-3"
              style={{
                color: colors.textPrimary,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              Receipts &amp; Screenshots
            </p>

            {/* File list */}
            {isLoadingReceipts ? (
              <p className="text-xs" style={{ color: colors.textSecondary }}>
                Loading…
              </p>
            ) : receiptFiles.length > 0 ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  marginBottom: 12,
                }}
              >
                {receiptFiles.map((f) => {
                  const filePath = `expenses/${editingId}/${f.name}`;
                  return (
                    <div
                      key={f.name}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "6px 10px",
                        background: colors.softCloud,
                        border: `1px solid ${colors.border}`,
                        borderRadius: radius.sm,
                      }}
                    >
                      <FileText
                        size={14}
                        style={{ color: colors.textSecondary, flexShrink: 0 }}
                      />
                      <span
                        className="text-xs"
                        style={{
                          color: colors.textPrimary,
                          flex: 1,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {f.name.replace(/^\d+-/, "")}
                      </span>
                      <button
                        onClick={() => handleReceiptDownload(filePath, f.name)}
                        disabled={loadingPreviewPath === filePath}
                        style={{
                          background: "none",
                          border: "none",
                          cursor:
                            loadingPreviewPath === filePath
                              ? "not-allowed"
                              : "pointer",
                          padding: 2,
                          color: colors.textSecondary,
                          opacity: loadingPreviewPath === filePath ? 0.4 : 1,
                          flexShrink: 0,
                        }}
                      >
                        <Download size={13} />
                      </button>
                      <button
                        onClick={() => handleReceiptDelete(filePath)}
                        disabled={deletingReceiptPath === filePath}
                        style={{
                          background: "none",
                          border: "none",
                          cursor:
                            deletingReceiptPath === filePath
                              ? "not-allowed"
                              : "pointer",
                          padding: 2,
                          color: colors.textSecondary,
                          opacity: deletingReceiptPath === filePath ? 0.4 : 1,
                          flexShrink: 0,
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {/* Drop zone */}
            {receiptFiles.length < MAX_RECEIPT_FILES && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingReceipt(true);
                }}
                onDragLeave={() => setIsDraggingReceipt(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingReceipt(false);
                  const file = e.dataTransfer.files[0];
                  if (file) handleReceiptUpload(file);
                }}
                onClick={() => receiptInputRef.current?.click()}
                style={{
                  border: `2px dashed ${isDraggingReceipt ? colors.mistyForest : colors.border}`,
                  borderRadius: radius.sm,
                  padding: "16px 12px",
                  textAlign: "center",
                  cursor: isUploadingReceipt ? "not-allowed" : "pointer",
                  background: isDraggingReceipt
                    ? colors.pastelSage + "30"
                    : colors.softCloud,
                  transition: "border-color 0.15s, background 0.15s",
                  opacity: isUploadingReceipt ? 0.6 : 1,
                }}
              >
                <Upload
                  size={18}
                  style={{ color: colors.textSecondary, margin: "0 auto 6px" }}
                />
                <p className="text-xs" style={{ color: colors.textSecondary }}>
                  {isUploadingReceipt
                    ? "Uploading…"
                    : "Drop a file or click to upload"}
                </p>
                <p
                  className="text-xs"
                  style={{
                    color: colors.textSecondary,
                    opacity: 0.6,
                    marginTop: 2,
                  }}
                >
                  PDF, JPEG, PNG, WEBP, HEIC · max 10 MB
                </p>
              </div>
            )}

            <input
              ref={receiptInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.heic"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleReceiptUpload(file);
                e.target.value = "";
              }}
            />

            {receiptError && (
              <p className="text-xs mt-2" style={{ color: "#ef4444" }}>
                {receiptError}
              </p>
            )}
          </div>
        </div>
      </AdminSheet>

      <AdminConfirm
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteExpense(pendingDelete.id)}
        title={pendingDelete ? `Delete ${pendingDelete.expense_name}?` : "Delete expense?"}
        body="Delete this expense?"
        confirmLabel="Delete"
        busyLabel="Deleting…"
        busy={deleting}
        tone="danger"
      />
    </div>
  );
}
