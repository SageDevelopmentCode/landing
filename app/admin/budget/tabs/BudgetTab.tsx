"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { gardenColors as colors } from "../../_garden/tokens";
import AdminSheet, { AdminConfirm } from "../../_garden/AdminSheet";
import { DataTable, type DataColumn } from "../../_garden/table";
import { useNotify } from "../../_garden/feedback";
import { SelectField, TextField } from "@/app/parent/_garden/fields";
import { btnGhostSm, btnSageSm, btnSheetPrimary } from "@/app/parent/_garden/ui";
import {
  BudgetExpense,
  BudgetLineItem,
  BudgetPieChart,
  BudgetVsActual,
  CATEGORIES,
  cardStyle,
  dbResult,
  fmt,
  supabase,
} from "../parts";


// ─── Budget Tab ───────────────────────────────────────────────────────────────

export function BudgetTab({
  lineItems,
  expenses,
  onRefresh,
}: {
  lineItems: BudgetLineItem[];
  expenses: BudgetExpense[];
  onRefresh: () => void;
}) {
  const db = supabase();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<BudgetLineItem>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState({
    category: CATEGORIES[0],
    item_name: "",
    planned_amount: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [disabledIds, setDisabledIds] = useState<Set<string>>(new Set());

  const toggleDisabled = (id: string) =>
    setDisabledIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const total = lineItems.reduce(
    (s, i) => (disabledIds.has(i.id) ? s : s + Number(i.planned_amount)),
    0,
  );

  const byCategory = lineItems.reduce<Record<string, BudgetLineItem[]>>(
    (acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    },
    {},
  );

  const byCategoryAmount = Object.fromEntries(
    Object.entries(byCategory).map(([cat, items]) => [
      cat,
      items.reduce((s, i) => s + Number(i.planned_amount), 0),
    ]),
  );

  const notify = useNotify();
  const [pendingDelete, setPendingDelete] = useState<BudgetLineItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function saveEdit(id: string) {
    setSaving(true);
    const res = await db
      .schema("budget")
      .from("line_items")
      .update({
        category: editValues.category,
        item_name: editValues.item_name,
        planned_amount: Number(editValues.planned_amount),
        notes: editValues.notes ?? null,
      })
      .eq("id", id);
    notify(dbResult(res), {
      success: `Budget item saved · ${editValues.item_name ?? ""}`,
      error: `Couldn't save · ${editValues.item_name ?? ""}`,
      retry: () => saveEdit(id),
    });
    setSaving(false);
    setEditingId(null);
    onRefresh();
  }

  async function deleteItem(id: string) {
    const item = lineItems.find((i) => i.id === id);
    setDeleting(true);
    const res = await db.schema("budget").from("line_items").delete().eq("id", id);
    setDeleting(false);
    setPendingDelete(null);
    notify(dbResult(res), {
      success: `Line item deleted · ${item?.item_name ?? ""}`,
      error: `Couldn't delete · ${item?.item_name ?? ""}`,
      retry: () => deleteItem(id),
    });
    onRefresh();
  }

  async function addItem() {
    if (!newItem.item_name.trim()) return;
    setSaving(true);
    const res = await db
      .schema("budget")
      .from("line_items")
      .insert({
        category: newItem.category,
        item_name: newItem.item_name,
        planned_amount: Number(newItem.planned_amount) || 0,
        notes: newItem.notes || null,
        sort_order: lineItems.length * 10,
      });
    notify(dbResult(res), {
      success: `Line item added · ${newItem.item_name}`,
      error: `Couldn't add · ${newItem.item_name}`,
      retry: addItem,
    });
    setSaving(false);
    setShowAdd(false);
    setNewItem({
      category: CATEGORIES[0],
      item_name: "",
      planned_amount: "",
      notes: "",
    });
    onRefresh();
  }

  const closeEdit = () => {
    setEditingId(null);
    setEditValues({});
  };

  const categoryOptions = CATEGORIES.map((c) => ({ value: c, label: c }));
  const editCategoryOptions = Array.from(
    new Set([
      ...(editValues.category && !CATEGORIES.includes(editValues.category) ? [editValues.category] : []),
      ...CATEGORIES,
    ]),
  ).map((c) => ({ value: c, label: c }));

  const columns: DataColumn<BudgetLineItem>[] = [
    { key: "category", label: "Category", width: "20%", render: (item) => <span className="text-[var(--sf-soft)]">{item.category}</span> },
    { key: "item", label: "Item", render: (item) => <span className="font-bold">{item.item_name}</span> },
    {
      key: "planned",
      label: "Planned Amount",
      width: "16%",
      render: (item) => <span className="font-extrabold tabular-nums">{fmt(Number(item.planned_amount))}</span>,
    },
    {
      key: "notes",
      label: "Notes",
      width: "22%",
      render: (item) => (
        <span className="block truncate text-[var(--sf-soft)]" title={item.notes ?? undefined}>
          {item.notes ?? "—"}
        </span>
      ),
    },
    { key: "actions", label: "Actions", hideLabel: true, width: "230px", render: (item) => rowActions(item) },
  ];

  function rowActions(item: BudgetLineItem) {
    const off = disabledIds.has(item.id);
    return (
      <span className="relative z-[1] flex flex-wrap justify-end gap-1.5" data-row-stop>
        <button
          type="button"
          className={btnGhostSm}
          onClick={() => toggleDisabled(item.id)}
          title={off ? "Re-enable" : "Exclude from total"}
          aria-pressed={off}
        >
          {off ? "Enable" : "Exclude"}
        </button>
        <button
          type="button"
          className={btnGhostSm}
          onClick={() => {
            setEditingId(item.id);
            setEditValues({
              category: item.category,
              item_name: item.item_name,
              planned_amount: item.planned_amount,
              notes: item.notes ?? "",
            });
          }}
          aria-label={`Edit ${item.item_name}`}
        >
          Edit
        </button>
        <button
          type="button"
          className={`${btnGhostSm} !text-[var(--sf-coral-deep)]`}
          onClick={() => setPendingDelete(item)}
          aria-label={`Delete ${item.item_name}`}
        >
          Del
        </button>
      </span>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-[var(--sf-soft)]">
          Monthly planned budget — {lineItems.length} line items
        </p>
        <button type="button" className={btnSageSm} onClick={() => setShowAdd(true)}>
          + Add Item
        </button>
      </div>

      {showAdd && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ ...cardStyle, padding: "20px" }}
          onSubmit={(e) => {
            e.preventDefault();
            addItem();
          }}
          aria-labelledby="budget-new-item-title"
        >
          <p id="budget-new-item-title" className="sf-display mb-3 text-lg" style={{ color: colors.textPrimary }}>
            New Line Item
          </p>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SelectField
              label="Category"
              value={newItem.category}
              onChange={(v) => setNewItem((p) => ({ ...p, category: v }))}
              options={categoryOptions}
            />
            <TextField
              label="Item Name"
              placeholder="e.g. Supplies"
              value={newItem.item_name}
              onChange={(v) => setNewItem((p) => ({ ...p, item_name: v }))}
            />
            <TextField
              label="Planned Amount ($)"
              type="number"
              inputMode="decimal"
              placeholder="0.00"
              value={newItem.planned_amount}
              onChange={(v) => setNewItem((p) => ({ ...p, planned_amount: v }))}
            />
            <TextField
              label="Notes"
              placeholder="Optional"
              value={newItem.notes}
              onChange={(v) => setNewItem((p) => ({ ...p, notes: v }))}
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className={btnSageSm} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
            <button type="button" className={btnGhostSm} onClick={() => setShowAdd(false)}>
              Cancel
            </button>
          </div>
        </motion.form>
      )}

      <BudgetPieChart byCategory={byCategoryAmount} total={total} />

      <BudgetVsActual lineItems={lineItems} expenses={expenses} />

      <div className="flex flex-col gap-4">
        {Object.entries(byCategory).map(([cat, items]) => {
          const catTotal = items.reduce((s, i) => (disabledIds.has(i.id) ? s : s + Number(i.planned_amount)), 0);
          return (
            <section key={`cat-${cat}`} aria-label={cat} className="flex flex-col gap-2">
              <h3 className="px-1 text-xs font-extrabold uppercase tracking-wide text-[var(--sf-sage-deep)]">
                {cat} — {fmt(catTotal)}
              </h3>
              <DataTable
                caption={`${cat} line items`}
                columns={columns}
                rows={items}
                rowKey={(item) => item.id}
                rowLabel={(item) => item.item_name}
                rowTone={(item) => (disabledIds.has(item.id) ? "opacity-40" : undefined)}
                renderCard={(item) => (
                  <span className="flex min-w-0 flex-col gap-2">
                    <span className="flex min-w-0 items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-extrabold">{item.item_name}</span>
                        <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{item.notes ?? "—"}</span>
                      </span>
                      <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{fmt(Number(item.planned_amount))}</span>
                    </span>
                    {rowActions(item)}
                  </span>
                )}
              />
            </section>
          );
        })}
        <div className="flex items-center justify-between gap-3 rounded-[22px] bg-[var(--sf-mint)]/60 px-5 py-4 text-[var(--sf-sage-deep)]">
          <span className="text-sm font-extrabold">Total Monthly Budget</span>
          <span className="sf-display text-xl tabular-nums">{fmt(total)}</span>
        </div>
      </div>

      <AdminSheet
        isOpen={editingId !== null}
        onClose={closeEdit}
        title="Edit Budget Item"
        icon="🧾"
        footer={
          <div className="flex gap-2">
            <button type="button" className={`${btnGhostSm} flex-1`} onClick={closeEdit}>
              Cancel
            </button>
            <button type="submit" form="budget-edit-item" className={`${btnSheetPrimary} flex-[2]`} disabled={saving}>
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        }
      >
        <form
          id="budget-edit-item"
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (editingId) saveEdit(editingId);
          }}
        >
          <SelectField
            label="Category"
            value={editValues.category ?? ""}
            onChange={(v) => setEditValues((prev) => ({ ...prev, category: v }))}
            options={editCategoryOptions}
          />
          <TextField
            label="Item Name"
            value={editValues.item_name ?? ""}
            onChange={(v) => setEditValues((prev) => ({ ...prev, item_name: v }))}
          />
          <TextField
            label="Planned Amount ($)"
            type="number"
            inputMode="decimal"
            value={String(editValues.planned_amount ?? "")}
            onChange={(v) => setEditValues((prev) => ({ ...prev, planned_amount: Number(v) }))}
          />
          <TextField
            label="Notes"
            value={editValues.notes ?? ""}
            onChange={(v) => setEditValues((prev) => ({ ...prev, notes: v }))}
          />
        </form>
      </AdminSheet>

      <AdminConfirm
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteItem(pendingDelete.id)}
        title={pendingDelete ? `Delete ${pendingDelete.item_name}?` : "Delete line item?"}
        body="Delete this line item?"
        confirmLabel="Delete"
        busyLabel="Deleting…"
        busy={deleting}
        tone="danger"
      />
    </div>
  );
}
