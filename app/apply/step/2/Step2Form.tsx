"use client";

import { useState } from "react";
import ApplyStepShell, { APPLY_STEP_LABELS } from "@/app/apply/_garden/ApplyStepShell";
import { ChoiceGroup, FollowUp, FormCard, Hint, SaveBar, inputCls } from "@/app/apply/_garden/fields";
import { TextField } from "@/app/parent/_garden/fields";
import { btnGhostSm } from "@/app/parent/_garden/ui";
import { saveApplicationStep2 } from "@/app/actions/saveApplicationStep2";
import { formatInternationalPhone } from "@/app/utils/formatPhone";
import { useSaveStep } from "@/app/apply/useSaveStep";

type InitialData = {
  g1_full_name?: string | null;
  g1_relationship?: string | null;
  g1_relationship_other?: string | null;
  g1_email?: string | null;
  g1_cell_phone?: string | null;
  g1_work_phone?: string | null;
  g1_preferred_contact?: string | null;
  g1_lives_with_child?: string | null;
  g1_has_custody?: string | null;
  g2_full_name?: string | null;
  g2_relationship?: string | null;
  g2_relationship_other?: string | null;
  g2_email?: string | null;
  g2_cell_phone?: string | null;
  g2_work_phone?: string | null;
  g2_preferred_contact?: string | null;
  g2_lives_with_child?: string | null;
  g2_has_custody?: string | null;
  has_custody_orders?: string | null;
  custody_orders_description?: string | null;
} | null;

const relationshipOptions = ["Mother", "Father", "Legal Guardian", "Other"];
const preferredContactOptions = ["Email", "Text", "Phone Call"];
const custodyOptions = ["Yes", "No", "Joint"];

/** Options are stored lower-cased, as before ("legal guardian", "phone call"). */
const toChoices = (labels: string[]) => labels.map((l) => ({ value: l.toLowerCase(), label: l }));

function GuardianSection({
  prefix,
  label,
  data,
  onChange,
  onRemove,
}: {
  prefix: "g1" | "g2";
  label: string;
  data: {
    fullName: string;
    relationship: string;
    relationshipOther: string;
    email: string;
    cellPhone: string;
    workPhone: string;
    preferredContact: string;
    livesWithChild: string;
    hasCustody: string;
  };
  onChange: (field: string, value: string) => void;
  onRemove?: () => void;
}) {
  return (
    <FormCard title={label}>
      <TextField
        label="Full Name"
        value={data.fullName}
        onChange={(v) => onChange("fullName", v)}
        placeholder="Jane Smith"
        autoComplete={prefix === "g1" ? "name" : "off"}
      />

      <div>
        <ChoiceGroup
          legend="Relationship to Child"
          options={toChoices(relationshipOptions)}
          value={data.relationship}
          onChange={(v) => onChange("relationship", v)}
          columns={2}
        />
        {data.relationship === "other" && (
          <input
            type="text"
            aria-label={`${label}: relationship to child`}
            value={data.relationshipOther}
            onChange={(e) => onChange("relationshipOther", e.target.value)}
            placeholder="Please specify"
            className={`${inputCls} mt-3`}
          />
        )}
      </div>

      <TextField
        label="Email"
        type="email"
        value={data.email}
        onChange={(v) => onChange("email", v)}
        placeholder="jane@example.com"
        autoComplete={prefix === "g1" ? "email" : "off"}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          label="Cell Phone"
          type="tel"
          inputMode="tel"
          value={data.cellPhone}
          onChange={(v) => onChange("cellPhone", formatInternationalPhone(v))}
          placeholder="(555) 000-0000"
        />
        <TextField
          label="Work Phone"
          optional
          type="tel"
          inputMode="tel"
          value={data.workPhone}
          onChange={(v) => onChange("workPhone", formatInternationalPhone(v))}
          placeholder="(555) 000-0000"
        />
      </div>

      <ChoiceGroup
        legend="Preferred Contact Method"
        options={toChoices(preferredContactOptions)}
        value={data.preferredContact}
        onChange={(v) => onChange("preferredContact", v)}
        columns={3}
      />

      <ChoiceGroup
        legend="Lives with child?"
        options={toChoices(["Yes", "No"])}
        value={data.livesWithChild}
        onChange={(v) => onChange("livesWithChild", v)}
      />

      <ChoiceGroup
        legend="Has legal custody?"
        options={toChoices(custodyOptions)}
        value={data.hasCustody}
        onChange={(v) => onChange("hasCustody", v)}
        columns={3}
      />

      {onRemove ? (
        <div>
          <button type="button" onClick={onRemove} className={btnGhostSm}>
            Remove Guardian 2
          </button>
          <Hint>Not adding a second guardian? Remove this section to continue.</Hint>
        </div>
      ) : null}
    </FormCard>
  );
}

export default function Step2Form({
  initialData,
  applicationId,
  guardianPrefill,
  accountInfo,
}: {
  initialData: InitialData;
  applicationId: string | null;
  guardianPrefill: InitialData;
  accountInfo: { full_name?: string | null; email?: string | null } | null;
}) {
  const d = initialData;
  // Use guardianPrefill for guardian fields if the current app has none
  const gp = guardianPrefill;

  const [g1, setG1] = useState({
    fullName: d?.g1_full_name ?? gp?.g1_full_name ?? accountInfo?.full_name ?? "",
    relationship: d?.g1_relationship ?? gp?.g1_relationship ?? "",
    relationshipOther: d?.g1_relationship_other ?? gp?.g1_relationship_other ?? "",
    email: d?.g1_email ?? gp?.g1_email ?? accountInfo?.email ?? "",
    cellPhone: d?.g1_cell_phone ?? gp?.g1_cell_phone ?? "",
    workPhone: d?.g1_work_phone ?? gp?.g1_work_phone ?? "",
    preferredContact: d?.g1_preferred_contact ?? gp?.g1_preferred_contact ?? "",
    livesWithChild: d?.g1_lives_with_child ?? gp?.g1_lives_with_child ?? "",
    hasCustody: d?.g1_has_custody ?? gp?.g1_has_custody ?? "",
  });

  const [g2, setG2] = useState({
    fullName: d?.g2_full_name ?? gp?.g2_full_name ?? "",
    relationship: d?.g2_relationship ?? gp?.g2_relationship ?? "",
    relationshipOther: d?.g2_relationship_other ?? gp?.g2_relationship_other ?? "",
    email: d?.g2_email ?? gp?.g2_email ?? "",
    cellPhone: d?.g2_cell_phone ?? gp?.g2_cell_phone ?? "",
    workPhone: d?.g2_work_phone ?? gp?.g2_work_phone ?? "",
    preferredContact: d?.g2_preferred_contact ?? gp?.g2_preferred_contact ?? "",
    livesWithChild: d?.g2_lives_with_child ?? gp?.g2_lives_with_child ?? "",
    hasCustody: d?.g2_has_custody ?? gp?.g2_has_custody ?? "",
  });

  const hasG2Data = !!(
    d?.g2_full_name || d?.g2_email || d?.g2_cell_phone ||
    gp?.g2_full_name || gp?.g2_email || gp?.g2_cell_phone
  );
  const [showG2, setShowG2] = useState(hasG2Data);
  const [hasCustodyOrders, setHasCustodyOrders] = useState(
    d?.has_custody_orders ?? gp?.has_custody_orders ?? ""
  );
  const [custodyOrdersDescription, setCustodyOrdersDescription] = useState(
    d?.custody_orders_description ?? gp?.custody_orders_description ?? ""
  );
  const { error, isPending, save } = useSaveStep("Step 2");

  // Each answer still needed, in page order, so the disabled button can say what's left.
  const guardianMissing = (g: typeof g1, who: string) =>
    [
      g.fullName.trim() === "" && "Full name",
      g.relationship === "" && "Relationship",
      g.relationship === "other" && g.relationshipOther.trim() === "" && "Relationship (please specify)",
      g.email.trim() === "" && "Email",
      g.cellPhone === "" && "Cell phone",
      g.preferredContact === "" && "Preferred contact",
      g.livesWithChild === "" && "Lives with child?",
      g.hasCustody === "" && "Has legal custody?",
    ]
      .filter((m): m is string => typeof m === "string")
      .map((m) => `${who}: ${m}`);

  const missing = [
    ...guardianMissing(g1, "Guardian 1"),
    ...(showG2 ? guardianMissing(g2, "Guardian 2") : []),
    ...(hasCustodyOrders === "" ? ["Custody orders?"] : []),
    ...(hasCustodyOrders === "yes" && custodyOrdersDescription.trim() === "" ? ["Custody restrictions or orders"] : []),
  ];
  const isFormValid = missing.length === 0;

  const updateG1 = (field: string, value: string) =>
    setG1((prev) => ({ ...prev, [field]: value }));
  const updateG2 = (field: string, value: string) =>
    setG2((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save(() =>
      saveApplicationStep2({
        g1FullName: g1.fullName,
        g1Relationship: g1.relationship,
        g1RelationshipOther: g1.relationshipOther,
        g1Email: g1.email,
        g1CellPhone: g1.cellPhone,
        g1WorkPhone: g1.workPhone,
        g1PreferredContact: g1.preferredContact,
        g1LivesWithChild: g1.livesWithChild,
        g1HasCustody: g1.hasCustody,
        g2FullName: showG2 ? g2.fullName : "",
        g2Relationship: showG2 ? g2.relationship : "",
        g2RelationshipOther: showG2 ? g2.relationshipOther : "",
        g2Email: showG2 ? g2.email : "",
        g2CellPhone: showG2 ? g2.cellPhone : "",
        g2WorkPhone: showG2 ? g2.workPhone : "",
        g2PreferredContact: showG2 ? g2.preferredContact : "",
        g2LivesWithChild: showG2 ? g2.livesWithChild : "",
        g2HasCustody: showG2 ? g2.hasCustody : "",
        hasCustodyOrders,
        custodyOrdersDescription: hasCustodyOrders === "yes" ? custodyOrdersDescription : "",
        applicationId,
      }),
    );
  };

  return (
    <ApplyStepShell
      step={2}
      total={5}
      stepLabels={APPLY_STEP_LABELS}
      tint="sky"
      photo={{ src: "/assets/Homeschool3.jpg", alt: "A parent and child reading and writing together at a table" }}
      panelTitle="Tell us about the parent or guardian."
      panelNote="We'll use this to keep you informed throughout the application process."
      backHref={applicationId ? `/apply/step/1?appId=${applicationId}` : "/apply/step/1"}
      title="Parent & Guardian info"
      subtitle="Tell us about the adults responsible for this child."
    >
      <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
        <GuardianSection prefix="g1" label="Guardian 1 (Primary Contact)" data={g1} onChange={updateG1} />

        {!showG2 ? (
          <button
            type="button"
            onClick={() => setShowG2(true)}
            className="flex min-h-14 items-center justify-center gap-2 rounded-[28px] border-2 border-dashed border-[var(--sf-ink)]/15 bg-white/60 px-5 text-sm font-extrabold text-[var(--sf-sage-deep)] transition hover:border-[var(--sf-sage)] hover:bg-[var(--sf-mint)]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
          >
            <span aria-hidden="true" className="text-lg leading-none">+</span>
            Add Guardian 2
          </button>
        ) : (
          <GuardianSection prefix="g2" label="Guardian 2" data={g2} onChange={updateG2} onRemove={() => setShowG2(false)} />
        )}

        <FormCard title="Custody">
          <div>
            <ChoiceGroup
              legend="Are there any custody orders or restrictions affecting who may pick up or communicate about this child?"
              options={toChoices(["Yes", "No"])}
              value={hasCustodyOrders}
              onChange={setHasCustodyOrders}
            />
            {hasCustodyOrders === "yes" && (
              <>
                <FollowUp
                  label="Custody restrictions or orders"
                  value={custodyOrdersDescription}
                  onChange={setCustodyOrdersDescription}
                  placeholder="Describe the custody restrictions or orders..."
                  rows={4}
                />
                <Hint>Please also bring a copy of relevant court orders.</Hint>
              </>
            )}
          </div>
        </FormCard>

        <SaveBar pending={isPending} disabled={!isFormValid} missing={missing} error={error} />
      </form>
    </ApplyStepShell>
  );
}
