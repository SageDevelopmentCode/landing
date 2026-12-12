"use client";

import { useState } from "react";
import ApplyStepShell, { APPLY_STEP_LABELS } from "@/app/apply/_garden/ApplyStepShell";
import { ChoiceGroup, FollowUp, FormCard, SaveBar } from "@/app/apply/_garden/fields";
import { CheckChipGroup } from "@/app/parent/_garden/fields";
import { saveApplicationStep3 } from "@/app/actions/saveApplicationStep3";
import { useSaveStep } from "@/app/apply/useSaveStep";

type InitialData = {
  has_medical_conditions?: string | null;
  medical_conditions_description?: string | null;
  has_allergies?: string | null;
  allergies_description?: string | null;
  has_emergency_medications?: string | null;
  emergency_medications_description?: string | null;
  history_flags?: string | null;
  history_explanation?: string | null;
  needs_aide?: string | null;
  needs_aide_description?: string | null;
} | null;

const HISTORY_FLAG_OPTIONS = [
  { value: "seizures", label: "Seizures" },
  { value: "asthma", label: "Asthma" },
  { value: "anxiety", label: "Anxiety" },
  { value: "elopement", label: "Elopement" },
  { value: "aggression", label: "Aggression" },
  { value: "self_harm", label: "Self-harm" },
  { value: "other_concerns", label: "Other concerns" },
];

const YES_NO = [
  { label: "Yes", value: "yes" },
  { label: "No", value: "no" },
];

export default function Step3Form({
  initialData,
  applicationId,
}: {
  initialData: InitialData;
  applicationId: string | null;
}) {
  const d = initialData;

  const [hasMedicalConditions, setHasMedicalConditions] = useState(d?.has_medical_conditions ?? "");
  const [medicalConditionsDescription, setMedicalConditionsDescription] = useState(d?.medical_conditions_description ?? "");
  const [hasAllergies, setHasAllergies] = useState(d?.has_allergies ?? "");
  const [allergiesDescription, setAllergiesDescription] = useState(d?.allergies_description ?? "");
  const [hasEmergencyMedications, setHasEmergencyMedications] = useState(d?.has_emergency_medications ?? "");
  const [emergencyMedicationsDescription, setEmergencyMedicationsDescription] = useState(d?.emergency_medications_description ?? "");
  const [historyFlags, setHistoryFlags] = useState<string[]>(
    d?.history_flags ? d.history_flags.split(",").filter(Boolean) : []
  );
  const [historyExplanation, setHistoryExplanation] = useState(d?.history_explanation ?? "");
  const [needsAide, setNeedsAide] = useState(d?.needs_aide ?? "");
  const [needsAideDescription, setNeedsAideDescription] = useState(d?.needs_aide_description ?? "");

  const { error, isPending, save } = useSaveStep("Step 3");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save(() =>
      saveApplicationStep3({
        hasMedicalConditions,
        medicalConditionsDescription: hasMedicalConditions === "yes" ? medicalConditionsDescription : "",
        hasAllergies,
        allergiesDescription: hasAllergies === "yes" ? allergiesDescription : "",
        hasEmergencyMedications,
        emergencyMedicationsDescription: hasEmergencyMedications === "yes" ? emergencyMedicationsDescription : "",
        historyFlags: historyFlags.join(","),
        historyExplanation: historyFlags.length > 0 ? historyExplanation : "",
        needsAide,
        needsAideDescription: (needsAide === "yes" || needsAide === "not_sure") ? needsAideDescription : "",
        applicationId,
      }),
    );
  };

  return (
    <ApplyStepShell
      step={3}
      total={5}
      stepLabels={APPLY_STEP_LABELS}
      tint="peach"
      photo={{ src: "/assets/ImageEleven.jpg", alt: "Two children working with clay at a table" }}
      panelTitle="Health, safety & support needs."
      panelNote="This helps us ensure we can fully support your child from day one."
      backHref={applicationId ? `/apply/step/2?appId=${applicationId}` : "/apply/step/2"}
      title="Health & Support Needs"
      subtitle="Help us understand how to best support your child."
    >
      <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
        <FormCard title="Health">
          <div>
            <ChoiceGroup
              legend="Does your child have any diagnosed medical conditions?"
              options={YES_NO}
              value={hasMedicalConditions}
              onChange={setHasMedicalConditions}
            />
            {hasMedicalConditions === "yes" && (
              <FollowUp
                label="Diagnosed medical conditions"
                value={medicalConditionsDescription}
                onChange={setMedicalConditionsDescription}
                placeholder="Please describe the condition(s)..."
              />
            )}
          </div>
          <div>
            <ChoiceGroup legend="Does your child have any allergies?" options={YES_NO} value={hasAllergies} onChange={setHasAllergies} />
            {hasAllergies === "yes" && (
              <FollowUp
                label="Allergies"
                value={allergiesDescription}
                onChange={setAllergiesDescription}
                placeholder="Please describe the allergy/allergies..."
              />
            )}
          </div>
          <div>
            <ChoiceGroup
              legend="Does your child use any life-saving emergency medications (e.g. EpiPen, rescue inhaler)?"
              options={YES_NO}
              value={hasEmergencyMedications}
              onChange={setHasEmergencyMedications}
            />
            {hasEmergencyMedications === "yes" && (
              <FollowUp
                label="Emergency medications"
                value={emergencyMedicationsDescription}
                onChange={setEmergencyMedicationsDescription}
                placeholder="Please describe the medication(s) and when they are used..."
              />
            )}
          </div>
        </FormCard>

        <FormCard title="Support">
          <div>
            <CheckChipGroup
              legend="Does your child have a history of any of the following? (Select all that apply)"
              options={HISTORY_FLAG_OPTIONS}
              value={historyFlags}
              onChange={setHistoryFlags}
            />
            {historyFlags.length > 0 && (
              <FollowUp
                label="Context or details about this history"
                value={historyExplanation}
                onChange={setHistoryExplanation}
                placeholder="Please provide any relevant context or details..."
              />
            )}
          </div>
          <div>
            <ChoiceGroup
              legend="Does your child require a 1:1 aide or paraprofessional?"
              options={[
                { label: "Yes", value: "yes" },
                { label: "No", value: "no" },
                { label: "Not sure", value: "not_sure" },
              ]}
              value={needsAide}
              onChange={setNeedsAide}
              columns={3}
            />
            {(needsAide === "yes" || needsAide === "not_sure") && (
              <FollowUp
                label="Type of support needed"
                value={needsAideDescription}
                onChange={setNeedsAideDescription}
                placeholder="Please describe the type of support needed..."
              />
            )}
          </div>
        </FormCard>

        <SaveBar pending={isPending} disabled={false} error={error} />
      </form>
    </ApplyStepShell>
  );
}
