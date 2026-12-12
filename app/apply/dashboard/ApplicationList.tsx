"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { updateApplication } from "@/app/actions/updateApplication";
import GardenIsland from "@/app/_garden/GardenIsland";
import GardenSheet from "@/app/parent/_garden/sheet";
import { useUnsavedGuard } from "@/app/parent/_garden/unsaved";
import { InlineError, inputCls } from "@/app/parent/_garden/fields";
import { Spinner, avatarTint, btnGhostSm, btnInkSm, btnSageSm, cardBase, getInitials } from "@/app/parent/_garden/ui";
import {
  PROGRAM_LABELS,
  PROGRAM_OPTIONS,
  DROP_IN_PROGRAM_OPTIONS,
  withCurrentOption,
} from "@/app/lib/application-programs";

type App = Record<string, string | null | boolean>;

const TOTAL_STEPS = 5;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatProgram(value: string | null | boolean | undefined) {
  if (!value || typeof value === "boolean") return null;
  return PROGRAM_LABELS[value] ?? value;
}

function getContinueStep(app: App): number {
  if (!app.g1_full_name) return 2;
  if (!app.has_medical_conditions && !app.medical_conditions_description) return 3;
  if (!app.learning_style) return 4;
  if (!app.g1_signature_name) return 5;
  return 1;
}

function str(v: string | null | boolean | undefined) {
  return typeof v === "string" && v.trim() !== "" ? v : null;
}

/** "Yes", plus the description when there is one ("Yes: peanuts"). */
function answer(flag: string | null | boolean | undefined, detail?: string | null | boolean) {
  const f = str(flag);
  if (!f) return null;
  const label = f === "not_sure" ? "Not sure" : f.charAt(0).toUpperCase() + f.slice(1);
  const d = str(detail);
  return d ? `${label}: ${d}` : label;
}

function formatDob(app: App) {
  const m = str(app.dob_month), d = str(app.dob_day), y = str(app.dob_year);
  return m && d && y ? `${m.padStart(2, "0")}/${d.padStart(2, "0")}/${y}` : null;
}

function formatAddress(app: App) {
  const street = str(app.address_street);
  const cityLine = [str(app.address_city), [str(app.address_state), str(app.address_zip)].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
  return [street, cityLine].filter(Boolean).join(", ") || null;
}

function childNameOf(app: App) {
  return str(app.preferred_name) ?? str(app.child_legal_name) ?? "—";
}

/** True when an edit changed a saved value. Empty inputs are stored as null. */
function draftDiffers(draft: App, saved: App) {
  const keys = new Set([...Object.keys(draft), ...Object.keys(saved)]);
  for (const key of keys) {
    if (draft[key] !== saved[key]) return true;
  }
  return false;
}

/** Status in words (never colour alone). */
function StatusLine({ app }: { app: App }) {
  if (app.status === "in_progress") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sf-butter)]/80 px-3 py-1 text-xs font-extrabold text-[#7a5b00]">
        In Progress · Step {getContinueStep(app)} of {TOTAL_STEPS}
      </span>
    );
  }
  if (app.status === "in_review") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sf-mint)] px-3 py-1 text-xs font-extrabold text-[var(--sf-sage-deep)]">
        ✓ Submitted · In Review
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sf-sky)] px-3 py-1 text-xs font-extrabold text-[#2d5d86]">
      Enrolling
    </span>
  );
}

// ─── Read-only + editable fields ─────────────────────────────────────────────

function field(label: string, value: string | null | boolean | undefined) {
  if (value == null || value === false || value === "") return null;
  const display = value === true ? "Yes" : value;
  return (
    <div key={label} className="flex flex-col gap-0.5">
      <span className="text-xs font-extrabold text-[var(--sf-soft)]">{label}</span>
      <span className="whitespace-pre-line break-words text-[15px] font-semibold text-[var(--sf-ink)]">{display}</span>
    </div>
  );
}

function EditField({
  label,
  fieldKey,
  draft,
  onChange,
  multiline = false,
}: {
  label: string;
  fieldKey: string;
  draft: App;
  onChange: (key: string, value: string) => void;
  multiline?: boolean;
}) {
  const id = useId();
  const value = draft[fieldKey] == null ? "" : String(draft[fieldKey]);
  return (
    <div className="flex flex-col">
      <label htmlFor={id} className="mb-1 text-xs font-extrabold text-[var(--sf-soft)]">
        {label}
      </label>
      {multiline ? (
        <textarea id={id} rows={3} value={value} onChange={(e) => onChange(fieldKey, e.target.value)} className={`${inputCls} resize-y`} />
      ) : (
        <input id={id} type="text" value={value} onChange={(e) => onChange(fieldKey, e.target.value)} className={inputCls} />
      )}
    </div>
  );
}

function SelectEdit({
  label,
  value,
  onChange,
  placeholder,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <div className="flex flex-col">
      <label htmlFor={id} className="mb-1 text-xs font-extrabold text-[var(--sf-soft)]">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${inputCls} cursor-pointer`}>
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const kids = Array.isArray(children) ? children.flat().filter(Boolean) : children;
  if (!kids || (Array.isArray(kids) && kids.length === 0)) return null;
  return (
    <section className={`${cardBase} p-5`}>
      <h3 className="mb-4 text-base font-extrabold leading-tight">{title}</h3>
      <div className="flex flex-col gap-3.5">{children}</div>
    </section>
  );
}

// ─── Details sheet ───────────────────────────────────────────────────────────

function DetailsSheet({
  app,
  open,
  onClose,
  onSave,
}: {
  app: App;
  open: boolean;
  onClose: () => void;
  onSave: (updated: App) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<App>(app);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const dirty = isEditing && draftDiffers(draft, app);
  const guard = useUnsavedGuard(dirty && !saving);

  function handleChange(key: string, value: string) {
    setDraft((prev) => ({ ...prev, [key]: value || null }));
  }

  function enterEdit() {
    setDraft(app);
    setSaveError(null);
    setSaved(false);
    setIsEditing(true);
  }

  function cancelEdit() {
    setIsEditing(false);
    setSaveError(null);
  }

  function requestDismiss() {
    if (saving) return;
    if (!isEditing) {
      onClose();
      return;
    }
    guard.confirm(cancelEdit);
  }

  async function handleSave() {
    if (!draft.id) return;
    setSaving(true);
    setSaveError(null);
    // Strip non-editable / metadata fields before sending
    const {
      id,
      user_id,
      created_at,
      updated_at,
      status,
      approved,
      approved_at,
      ...editableFields
    } = draft;
    void [id, user_id, created_at, updated_at, status, approved, approved_at];
    try {
      const result = await updateApplication(draft.id as string, editableFields as Record<string, string | null>);
      if ("error" in result && result.error) {
        setSaveError(result.error);
        return;
      }
      onSave(result.data as App);
      setIsEditing(false);
      setSaved(true);
    } catch {
      setSaveError("We couldn't save your changes. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const ef = (label: string, key: string, multiline = false) => (
    <EditField key={key} label={label} fieldKey={key} draft={draft} onChange={handleChange} multiline={multiline} />
  );
  const shown = isEditing ? draft : app;

  const footer = isEditing ? (
    <div className="flex gap-3">
      <button type="button" onClick={cancelEdit} disabled={saving} className={`${btnGhostSm} flex-1`}>
        Cancel
      </button>
      <button type="button" onClick={handleSave} disabled={saving} className={`${btnSageSm} flex-1`}>
        {saving ? (
          <>
            <Spinner /> Saving…
          </>
        ) : (
          "Save"
        )}
      </button>
    </div>
  ) : (
    <button type="button" onClick={enterEdit} className={`${btnInkSm} w-full`}>
      Edit
    </button>
  );

  return (
    <>
      <GardenSheet
        open={open}
        onClose={requestDismiss}
        title={childNameOf(shown)}
        icon="🌱"
        note={isEditing ? "Editing · unsaved changes" : "Application"}
        footer={footer}
      >
        <div className="flex flex-col gap-4">
        {saveError ? <InlineError>{saveError}</InlineError> : null}
        {saved && !isEditing ? (
          <p role="status" className="rounded-[16px] bg-[var(--sf-mint)]/80 px-4 py-3 text-sm font-bold text-[var(--sf-sage-deep)]">
            ✓ Changes saved
          </p>
        ) : null}

        {isEditing ? (
          <>
            <Section title="Child's Details">
              <SelectEdit
                label="Program"
                value={draft.program == null ? "" : String(draft.program)}
                onChange={(v) => handleChange("program", v)}
                placeholder="Select program"
                options={withCurrentOption(PROGRAM_OPTIONS, draft.program == null ? null : String(draft.program))}
              />
              {String(draft.program) === "homeschool_drop_in" && (
                <SelectEdit
                  label="Drop-In Program"
                  value={draft.drop_in_program == null ? "" : String(draft.drop_in_program)}
                  onChange={(v) => handleChange("drop_in_program", v)}
                  placeholder="Select drop-in program"
                  options={withCurrentOption(
                    DROP_IN_PROGRAM_OPTIONS,
                    draft.drop_in_program == null ? null : String(draft.drop_in_program),
                  )}
                />
              )}
              {ef("Legal Name", "child_legal_name")}
              {ef("Preferred Name", "preferred_name")}
              <div className="grid grid-cols-3 gap-2.5">
                {ef("Birth Month", "dob_month")}
                {ef("Birth Day", "dob_day")}
                {ef("Birth Year", "dob_year")}
              </div>
              {ef("Grade", "child_grade")}
              {ef("Street Address", "address_street")}
              {ef("City", "address_city")}
              <div className="grid grid-cols-2 gap-2.5">
                {ef("State", "address_state")}
                {ef("Zip", "address_zip")}
              </div>
              {ef("Homeschooled", "is_homeschooled")}
              {ef("Previous Schools", "previous_schools_list", true)}
              {ef("Special Interests", "special_interests", true)}
            </Section>

            <Section title="Guardian Info">
              {ef("Guardian 1 Name", "g1_full_name")}
              {ef("Relationship", "g1_relationship")}
              {ef("Email", "g1_email")}
              {ef("Cell Phone", "g1_cell_phone")}
              {ef("Work Phone", "g1_work_phone")}
              {ef("Preferred Contact", "g1_preferred_contact")}
              {ef("Lives with Child", "g1_lives_with_child")}
              {ef("Has Custody", "g1_has_custody")}
              {ef("Guardian 2 Name", "g2_full_name")}
              {ef("Relationship (G2)", "g2_relationship")}
              {ef("Email (G2)", "g2_email")}
              {ef("Cell Phone (G2)", "g2_cell_phone")}
              {ef("Work Phone (G2)", "g2_work_phone")}
              {ef("Preferred Contact (G2)", "g2_preferred_contact")}
              {ef("Lives with Child (G2)", "g2_lives_with_child")}
              {ef("Has Custody (G2)", "g2_has_custody")}
              {ef("Custody Orders", "has_custody_orders")}
            </Section>

            <Section title="Health & Support">
              {ef("Medical Conditions", "medical_conditions_description", true)}
              {ef("Allergies", "allergies_description", true)}
              {ef("Emergency Medications", "emergency_medications_description", true)}
              {ef("History Flags", "history_flags")}
              {ef("Needs Aide", "needs_aide")}
            </Section>

            <Section title="Learning Profile">
              {ef("Learning Style", "learning_style", true)}
              {ef("Strengths & Interests", "strengths_interests", true)}
              {ef("Current Challenges", "current_challenges", true)}
              {ef("Dysregulation Response", "dysregulation_response", true)}
              {ef("Regulation Strategies", "regulation_strategies", true)}
              {ef("Activities to Avoid", "activities_to_avoid", true)}
            </Section>

            <Section title="Signatures">
              <p className="text-xs font-bold text-[var(--sf-soft)]">🔒 Signatures cannot be edited.</p>
              {field("Guardian 1 Signature", app.g1_signature_name)}
              {field("Signature Date", app.g1_signature_date)}
              {field("Guardian 2 Signature", app.g2_signature_name)}
              {field("Signature Date (G2)", app.g2_signature_date)}
            </Section>
          </>
        ) : (
          <>
            <div>
              <StatusLine app={app} />
            </div>
            <Section title="Child's Details">
              {field("Program", formatProgram(app.program))}
              {app.program === "homeschool_drop_in" && field("Drop-In Program", formatProgram(app.drop_in_program))}
              {field("Legal Name", app.child_legal_name)}
              {field("Preferred Name", app.preferred_name)}
              {field("Date of Birth", formatDob(app))}
              {field("Age", app.child_age == null ? null : String(app.child_age))}
              {field("Grade", app.child_grade)}
              {field("Address", formatAddress(app))}
              {field("Homeschooled", answer(app.is_homeschooled, app.homeschool_explanation))}
              {field("Previous Schools", answer(app.previous_schools, app.previous_schools_list))}
              {field("Special Interests", app.special_interests)}
            </Section>

            <Section title="Guardian Info">
              {field("Guardian 1 Name", app.g1_full_name)}
              {field("Relationship", app.g1_relationship)}
              {field("Email", app.g1_email)}
              {field("Cell Phone", app.g1_cell_phone)}
              {field("Work Phone", app.g1_work_phone)}
              {field("Preferred Contact", app.g1_preferred_contact)}
              {field("Lives with Child", app.g1_lives_with_child)}
              {field("Has Custody", app.g1_has_custody)}
              {app.g2_full_name ? (
                <div key="g2" className="mt-1 flex flex-col gap-3.5 border-t-2 border-dashed border-[var(--sf-ink)]/10 pt-4">
                  {field("Guardian 2 Name", app.g2_full_name)}
                  {field("Relationship", app.g2_relationship)}
                  {field("Email", app.g2_email)}
                  {field("Cell Phone", app.g2_cell_phone)}
                  {field("Work Phone", app.g2_work_phone)}
                  {field("Preferred Contact", app.g2_preferred_contact)}
                  {field("Lives with Child", app.g2_lives_with_child)}
                  {field("Has Custody", app.g2_has_custody)}
                </div>
              ) : null}
              {field("Custody Orders", answer(app.has_custody_orders, app.custody_orders_description))}
            </Section>

            <Section title="Health & Support">
              {field("Medical Conditions", answer(app.has_medical_conditions, app.medical_conditions_description))}
              {field("Allergies", answer(app.has_allergies, app.allergies_description))}
              {field("Emergency Medications", answer(app.has_emergency_medications, app.emergency_medications_description))}
              {field("History Flags", str(app.history_flags) ? [app.history_flags, str(app.history_explanation)].filter(Boolean).join(": ") : null)}
              {field("Needs Aide", answer(app.needs_aide, app.needs_aide_description))}
            </Section>

            <Section title="Learning Profile">
              {field("Learning Style", app.learning_style)}
              {field("Strengths & Interests", app.strengths_interests)}
              {field("Current Challenges", app.current_challenges)}
              {field("Dysregulation Response", app.dysregulation_response)}
              {field("Regulation Strategies", app.regulation_strategies)}
              {field("Activities to Avoid", app.activities_to_avoid)}
            </Section>

            <Section title="Signatures">
              {field("Guardian 1 Signature", app.g1_signature_name)}
              {field("Signature Date", app.g1_signature_date)}
              {field("Guardian 2 Signature", app.g2_signature_name)}
              {field("Signature Date (G2)", app.g2_signature_date)}
            </Section>
          </>
        )}
        </div>
      </GardenSheet>
      {guard.dialog}
    </>
  );
}

// ─── Child polaroid card ─────────────────────────────────────────────────────

const TILTS = ["-2deg", "1.5deg", "-1deg", "2deg"];

function ChildCard({ app, index, onView }: { app: App; index: number; onView: (app: App) => void }) {
  const reduce = useReducedMotion();
  const childName = childNameOf(app);
  const isInProgress = app.status === "in_progress";
  const id = (app.id as string | null) ?? String(index);

  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut", delay: index * 0.07 }}
      className="min-w-0"
    >
      <div
        className="sf-polaroid flex h-full flex-col transition-transform duration-300 hover:!rotate-0 focus-within:!rotate-0"
        style={{ rotate: TILTS[index % TILTS.length] }}
      >
        <div className={`relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[3px] ${avatarTint(id)}`}>
          <span className="sf-display text-5xl text-[var(--sf-ink)]/80" aria-hidden="true">
            {getInitials(childName === "—" ? "?" : childName)}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-3 px-1.5 pb-1 pt-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-extrabold leading-tight">{childName}</h3>
            <p className="mt-0.5 truncate text-sm font-semibold text-[var(--sf-soft)]">
              {[app.child_grade ? `Grade ${app.child_grade as string}` : null, formatProgram(app.program)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div>
            <StatusLine app={app} />
          </div>
          <div className="flex-1" />
          {isInProgress ? (
            <Link href={`/apply/step/${getContinueStep(app)}?appId=${app.id as string}`} className={`${btnInkSm} w-full`}>
              Continue <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <button type="button" onClick={() => onView(app)} className={`${btnGhostSm} w-full`}>
              View / Edit
            </button>
          )}
        </div>
      </div>
    </motion.li>
  );
}

function StartApplicationCard() {
  return (
    <li className="min-w-0">
      <Link
        href="/apply/step/1?new=1"
        className="group flex h-full min-h-[260px] flex-col items-center justify-center gap-3 rounded-[28px] border-2 border-dashed border-[var(--sf-ink)]/15 bg-white/50 p-5 text-center transition hover:border-[var(--sf-sage)] hover:bg-[var(--sf-mint)]/40 focus-visible:border-[var(--sf-sage)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
      >
        <span
          className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--sf-mint)] text-3xl font-extrabold leading-none text-[var(--sf-sage-deep)] transition group-hover:rotate-90"
          aria-hidden="true"
        >
          +
        </span>
        <span>
          <span className="block text-base font-extrabold text-[var(--sf-ink)]">Start Application</span>
          <span className="sf-hand mt-0.5 block text-lg text-[var(--sf-sage-deep)]">Add another child</span>
        </span>
      </Link>
    </li>
  );
}

// ─── Empty state ─────────────────────────────────────────────────────────────

const STEPS = [
  { num: 1, label: "Tell us about your child" },
  { num: 2, label: "Share health & guardian info" },
  { num: 3, label: "Sign and submit" },
];

function EmptyState() {
  return (
    <div className="rounded-[36px] bg-[var(--sf-mint)]/50 px-6 py-12 text-center sm:px-10 sm:py-14">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-3xl shadow-[0_6px_0_0_rgba(43,42,38,0.08)]" aria-hidden="true">
        🌱
      </span>
      <h2 className="sf-display mt-6 text-3xl leading-tight sm:text-4xl">Let&apos;s find the right fit for your child.</h2>
      <p className="mx-auto mt-3 max-w-md text-base font-semibold leading-relaxed text-[var(--sf-soft)]">
        The application takes about 10 minutes and is saved automatically as you go.
      </p>
      <ol className="mx-auto mt-8 flex max-w-2xl flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center">
        {STEPS.map((step) => (
          <li key={step.num} className="flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 text-left text-sm font-extrabold text-[var(--sf-ink)] ring-1 ring-[var(--sf-ink)]/[0.06]">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sf-butter)] text-xs" aria-hidden="true">
              {step.num}
            </span>
            {step.label}
          </li>
        ))}
      </ol>
      <Link href="/apply/step/1?new=1" className={`${btnInkSm} mt-9 min-h-[52px] px-8 text-base`}>
        Start New Application <span aria-hidden="true">→</span>
      </Link>
      <p className="mt-4 text-xs font-bold text-[var(--sf-soft)]">Saved automatically · Takes ~10 minutes</p>
    </div>
  );
}

// ─── ApplicationList ─────────────────────────────────────────────────────────

/** Also rendered by the admin "view as parent" page, so it brings its own Garden scope. */
export default function ApplicationList({ apps: initialApps }: { apps: App[] }) {
  const [apps, setApps] = useState<App[]>(initialApps);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedApp = apps.find((a) => a.id === selectedId) ?? null;

  function handleSave(updated: App) {
    setApps((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  }

  if (apps.length === 0) {
    return (
      <GardenIsland className="text-[var(--sf-ink)]">
        <EmptyState />
      </GardenIsland>
    );
  }

  return (
    <GardenIsland className="text-[var(--sf-ink)]">
      <ul className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
        {apps.map((app, i) => (
          <ChildCard
            key={(app.id as string | null | undefined) ?? i}
            app={app}
            index={i}
            onView={(a) => setSelectedId((a.id as string | null) ?? null)}
          />
        ))}
        <StartApplicationCard />
      </ul>
      {selectedApp ? (
        <DetailsSheet
          key={selectedApp.id as string}
          app={selectedApp}
          open
          onClose={() => setSelectedId(null)}
          onSave={handleSave}
        />
      ) : null}
    </GardenIsland>
  );
}
