"use client";

import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { Plus, Search } from "lucide-react";
import AdminSheet, { AdminConfirm } from "../../_garden/AdminSheet";
import { DataTable, type DataColumn } from "../../_garden/table";
import { StatusPill } from "../../_garden/status";
import { PersonAvatar } from "../../_garden/avatar";
import { useNotify } from "../../_garden/feedback";
import { CheckboxRow, IconButton, TextField, TrashIcon, inputCls } from "@/app/parent/_garden/fields";
import { EmptyState } from "@/app/parent/_garden/states";
import { Spinner, btnInkSm, btnSheetPrimary } from "@/app/parent/_garden/ui";
import type { TuitionCode, ParentOption } from "./page";

function formatDollars(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
}

type Result = { success: boolean; error?: string };

/** Run a fetch to the tuition-codes API and turn it into a `{ success, error }` result. */
async function callApi(input: string, init: RequestInit, fallback: string): Promise<Result & { json?: { data?: unknown; error?: string } }> {
  try {
    const res = await fetch(input, init);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { success: false, error: json.error ?? fallback, json };
    return { success: true, json };
  } catch {
    return { success: false, error: fallback };
  }
}

// ── Parent picker (combobox) ──────────────────────────────────────────────────

function ParentCombobox({
  parents,
  search,
  setSearch,
  selected,
  setSelected,
}: {
  parents: ParentOption[];
  search: string;
  setSearch: (v: string) => void;
  selected: ParentOption | null;
  setSelected: (p: ParentOption | null) => void;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const filtered = parents
    .filter((p) => {
      const q = search.toLowerCase();
      return (p.full_name?.toLowerCase().includes(q) ?? false) || (p.email?.toLowerCase().includes(q) ?? false);
    })
    .slice(0, 20);
  const showList = open && filtered.length > 0;
  const optionId = (i: number) => `${id}-opt-${i}`;

  function pick(p: ParentOption) {
    setSelected(p);
    setOpen(false);
    setActiveIndex(-1);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && showList && activeIndex >= 0 && filtered[activeIndex]) {
      e.preventDefault();
      pick(filtered[activeIndex]);
    } else if (e.key === "Escape" && open) {
      // Close the list only; the sheet stays open.
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div className="relative min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
        Parent <span className="font-bold text-[var(--sf-soft)]/80">(optional)</span>
      </label>
      <Search className="pointer-events-none absolute bottom-4 left-4 h-4 w-4 text-[var(--sf-soft)]" aria-hidden="true" />
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        autoComplete="off"
        placeholder="Search by name or email…"
        value={selected ? `${selected.full_name ?? ""} (${selected.email ?? ""})` : search}
        onFocus={() => {
          if (selected) {
            setSelected(null);
            setSearch("");
          }
          setOpen(true);
        }}
        onChange={(e) => {
          setSearch(e.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className={`${inputCls} !pl-11`}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Parents"
          className="absolute z-20 mt-2 max-h-[260px] w-full overflow-y-auto rounded-[20px] bg-white py-1.5 shadow-[0_24px_60px_-24px_rgba(43,42,38,0.45)] ring-1 ring-[var(--sf-ink)]/10"
        >
          {filtered.map((p, i) => (
            <li
              key={p.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === activeIndex}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              onMouseEnter={() => setActiveIndex(i)}
              className={`flex cursor-pointer items-center gap-3 px-4 py-2 ${i === activeIndex ? "bg-[var(--sf-cream)]" : ""}`}
            >
              <PersonAvatar id={p.id} name={p.full_name ?? p.email} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-extrabold text-[var(--sf-ink)]">{p.full_name ?? "(no name)"}</span>
                <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{p.email}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Active toggle ─────────────────────────────────────────────────────────────

function ActiveToggle({ code, busy, onToggle }: { code: TuitionCode; busy: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={code.active}
      aria-label={`Active · ${code.code}`}
      data-row-stop
      onClick={onToggle}
      disabled={busy}
      aria-busy={busy || undefined}
      title={code.active ? "Click to deactivate" : "Click to activate"}
      className="inline-flex min-h-9 items-center rounded-full transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-60 cursor-pointer"
    >
      <StatusPill tint={code.active ? "mint" : "coral"} size="xs" dot>
        {code.active ? "Active" : "Inactive"}
      </StatusPill>
      {busy ? <Spinner className="ml-1 h-3.5 w-3.5" /> : null}
    </button>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function TuitionCodesClient({
  initialCodes,
  parents,
}: {
  initialCodes: TuitionCode[];
  parents: ParentOption[];
}) {
  const notify = useNotify();
  const [codes, setCodes] = useState<TuitionCode[]>(initialCodes);
  const [parentSearch, setParentSearch] = useState("");
  const [selectedParent, setSelectedParent] = useState<ParentOption | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const [form, setForm] = useState({
    code: "",
    label: "",
    amount_dollars: "",
    active: true,
  });

  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TuitionCode | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleCreate(e?: FormEvent) {
    e?.preventDefault();
    setCreateError(null);

    const amount_cents = Math.round(parseFloat(form.amount_dollars) * 100);
    if (isNaN(amount_cents) || amount_cents <= 0) {
      setCreateError("Amount must be a positive number.");
      return;
    }

    const code = form.code.trim().toUpperCase();
    setCreating(true);
    try {
      const result = await callApi(
        "/api/admin/tuition-codes",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            label: form.label.trim(),
            amount_cents,
            parent_id: selectedParent?.id ?? null,
            active: form.active,
          }),
        },
        "Failed to create code.",
      );
      notify(result, {
        success: `Tuition code created · ${code}`,
        successMessage: `${form.label.trim()} · ${formatDollars(amount_cents)}`,
        error: `Couldn't create tuition code · ${code}`,
        retry: () => void handleCreate(),
      });
      if (!result.success) {
        setCreateError(result.error ?? "Failed to create code.");
        return;
      }

      const newCode: TuitionCode = {
        ...(result.json?.data as TuitionCode),
        parent_name: selectedParent?.full_name ?? null,
        parent_email: selectedParent?.email ?? null,
      };
      setCodes((prev) => [newCode, ...prev]);
      setForm({ code: "", label: "", amount_dollars: "", active: true });
      setSelectedParent(null);
      setParentSearch("");
      setSheetOpen(false);
    } finally {
      setCreating(false);
    }
  }

  async function handleToggle(code: TuitionCode, active: boolean) {
    setActionError(null);
    setTogglingId(code.id);
    const result = await callApi(
      "/api/admin/tuition-codes",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: code.id, active }),
      },
      "Failed to update.",
    );
    setTogglingId(null);
    notify(result, {
      success: `${code.code} ${active ? "activated" : "deactivated"}`,
      error: `Couldn't update tuition code · ${code.code}`,
      retry: () => void handleToggle(code, active),
    });
    if (!result.success) {
      setActionError(result.error ?? "Failed to update.");
      return;
    }
    setCodes((prev) => prev.map((c) => (c.id === code.id ? { ...c, active } : c)));
  }

  async function handleDelete(code: TuitionCode) {
    setActionError(null);
    setDeleting(true);
    const result = await callApi(`/api/admin/tuition-codes?id=${code.id}`, { method: "DELETE" }, "Failed to delete.");
    setDeleting(false);
    setPendingDelete(null);
    notify(result, {
      success: `Tuition code deleted · ${code.code}`,
      error: `Couldn't delete tuition code · ${code.code}`,
      retry: () => void handleDelete(code),
    });
    if (!result.success) {
      setActionError(result.error ?? "Failed to delete.");
      return;
    }
    setCodes((prev) => prev.filter((c) => c.id !== code.id));
  }

  const codePill = (code: TuitionCode) => (
    <code className="rounded-[8px] bg-[var(--sf-mint)]/60 px-2 py-0.5 font-mono text-[13px] font-bold text-[var(--sf-sage-deep)]">
      {code.code}
    </code>
  );

  const parentCell = (code: TuitionCode) =>
    code.parent_name || code.parent_email ? (
      <span className="block min-w-0">
        {code.parent_name && <span className="block truncate font-bold">{code.parent_name}</span>}
        {code.parent_email && <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{code.parent_email}</span>}
      </span>
    ) : (
      <span className="text-[13px] font-semibold text-[var(--sf-soft)]">Any parent</span>
    );

  const deleteButton = (code: TuitionCode) => (
    <span data-row-stop className="inline-flex">
      <IconButton label={`Delete ${code.code}`} tone="coral" onClick={() => setPendingDelete(code)}>
        <TrashIcon />
      </IconButton>
    </span>
  );

  const columns: DataColumn<TuitionCode>[] = [
    { key: "code", label: "Code", width: "16%", render: codePill },
    { key: "label", label: "Label", render: (c) => <span className="font-bold text-[var(--sf-ink)]">{c.label}</span> },
    { key: "amount", label: "Amount", width: "12%", render: (c) => <span className="font-extrabold tabular-nums">{formatDollars(c.amount_cents)}</span> },
    { key: "parent", label: "Parent", width: "24%", render: parentCell },
    {
      key: "status",
      label: "Status",
      width: "12%",
      render: (c) => <ActiveToggle code={c} busy={togglingId === c.id} onToggle={() => void handleToggle(c, !c.active)} />,
    },
    { key: "actions", label: "Actions", hideLabel: true, width: "64px", render: deleteButton },
  ];

  const openSheet = () => {
    setCreateError(null);
    setSheetOpen(true);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold text-[var(--sf-soft)]" aria-live="polite">
          {codes.length} code{codes.length === 1 ? "" : "s"} · {codes.filter((c) => c.active).length} active
        </p>
        <button type="button" onClick={openSheet} className={btnInkSm}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New tuition code
        </button>
      </div>

      {/* Action error */}
      {actionError && (
        <p role="alert" className="rounded-[18px] bg-[var(--sf-coral)]/15 px-4 py-3 text-sm font-bold text-[var(--sf-coral-deep)]">
          {actionError}
        </p>
      )}

      {codes.length === 0 ? (
        <EmptyState
          emoji="🎟️"
          title="No tuition codes yet."
          action={
            <button type="button" onClick={openSheet} className={btnInkSm}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create New Tuition Code
            </button>
          }
        />
      ) : (
        <DataTable
          caption="Tuition codes"
          columns={columns}
          rows={codes}
          rowKey={(c) => c.id}
          rowLabel={(c) => `${c.code} · ${c.label}`}
          renderCard={(c) => (
            <span className="flex min-w-0 flex-col gap-2">
              <span className="flex min-w-0 items-start justify-between gap-3">
                <span className="min-w-0">
                  {codePill(c)}
                  <span className="mt-1 block text-[15px] font-extrabold">{c.label}</span>
                </span>
                <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{formatDollars(c.amount_cents)}</span>
              </span>
              <span className="text-sm">{parentCell(c)}</span>
              <span className="flex items-center justify-between gap-3">
                <ActiveToggle code={c} busy={togglingId === c.id} onToggle={() => void handleToggle(c, !c.active)} />
                {deleteButton(c)}
              </span>
            </span>
          )}
        />
      )}

      {/* Create form */}
      <AdminSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Create New Tuition Code"
        icon="🎟️"
        footer={
          <button type="submit" form="tuition-code-form" disabled={creating} aria-busy={creating || undefined} className={btnSheetPrimary}>
            {creating ? <Spinner /> : null}
            {creating ? "Creating…" : "Create Code"}
          </button>
        }
      >
        <form id="tuition-code-form" onSubmit={(e) => void handleCreate(e)} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Code"
              required
              placeholder="e.g. SMITH900"
              value={form.code}
              onChange={(v) => setForm((f) => ({ ...f, code: v }))}
              autoCapitalize="characters"
            />
            <TextField
              label="Amount ($)"
              required
              type="number"
              inputMode="decimal"
              step="0.01"
              min="1"
              placeholder="e.g. 1500.00"
              value={form.amount_dollars}
              onChange={(v) => setForm((f) => ({ ...f, amount_dollars: v }))}
            />
          </div>
          <TextField
            label="Label"
            required
            placeholder="e.g. Smith Family — Summer 2026"
            value={form.label}
            onChange={(v) => setForm((f) => ({ ...f, label: v }))}
          />

          <ParentCombobox
            parents={parents}
            search={parentSearch}
            setSearch={setParentSearch}
            selected={selectedParent}
            setSelected={setSelectedParent}
          />

          <CheckboxRow checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))}>
            Active
          </CheckboxRow>

          {createError && (
            <p role="alert" className="rounded-[16px] bg-[var(--sf-coral)]/15 px-4 py-3 text-sm font-bold text-[var(--sf-coral-deep)]">
              {createError}
            </p>
          )}
        </form>
      </AdminSheet>

      <AdminConfirm
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && void handleDelete(pendingDelete)}
        title={pendingDelete ? `Delete ${pendingDelete.code}?` : "Delete tuition code?"}
        body="Delete this tuition code? This cannot be undone."
        confirmLabel="Delete"
        busyLabel="Deleting…"
        busy={deleting}
        tone="danger"
      />
    </div>
  );
}
