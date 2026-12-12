"use client";

import { useState } from "react";
import ApplyStepShell, { APPLY_STEP_LABELS } from "@/app/apply/_garden/ApplyStepShell";
import { FormCard, SaveBar } from "@/app/apply/_garden/fields";
import { TextArea } from "@/app/parent/_garden/fields";
import { saveApplicationStep4 } from "@/app/actions/saveApplicationStep4";
import { useSaveStep } from "@/app/apply/useSaveStep";

type InitialData = {
  learning_style?: string | null;
  strengths_interests?: string | null;
  current_challenges?: string | null;
  dysregulation_response?: string | null;
  regulation_strategies?: string | null;
  activities_to_avoid?: string | null;
} | null;

export default function Step4Form({
  initialData,
  applicationId,
}: {
  initialData: InitialData;
  applicationId: string | null;
}) {
  const d = initialData;

  const [learningStyle, setLearningStyle] = useState(d?.learning_style ?? "");
  const [strengthsInterests, setStrengthsInterests] = useState(d?.strengths_interests ?? "");
  const [currentChallenges, setCurrentChallenges] = useState(d?.current_challenges ?? "");
  const [dysregulationResponse, setDysregulationResponse] = useState(d?.dysregulation_response ?? "");
  const [regulationStrategies, setRegulationStrategies] = useState(d?.regulation_strategies ?? "");
  const [activitiesToAvoid, setActivitiesToAvoid] = useState(d?.activities_to_avoid ?? "");

  const { error, isPending, save } = useSaveStep("Step 4");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save(() =>
      saveApplicationStep4({
        learningStyle,
        strengthsInterests,
        currentChallenges,
        dysregulationResponse,
        regulationStrategies,
        activitiesToAvoid,
        applicationId,
      }),
    );
  };

  return (
    <ApplyStepShell
      step={4}
      total={5}
      stepLabels={APPLY_STEP_LABELS}
      tint="lav"
      photo={{ src: "/assets/Homeschool2.jpg", alt: "A child reading a book closely at a table" }}
      panelTitle="Tell us about how your child learns."
      panelNote="This helps us tailor our approach to your child's unique learning profile."
      backHref={applicationId ? `/apply/step/3?appId=${applicationId}` : "/apply/step/3"}
      title="Learning Profile & Preferences"
      subtitle={<>All fields are optional — share as much or as little as you&apos;d like.</>}
    >
      <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
        <FormCard title="How they learn">
          <TextArea
            label="How would you describe your child's learning style and personality?"
            value={learningStyle}
            onChange={setLearningStyle}
            placeholder="e.g., very active, quiet observer, hands-on, sensitive to noise, loves art..."
            rows={4}
          />
          <TextArea
            label="What are your child's strengths, interests, and passions?"
            value={strengthsInterests}
            onChange={setStrengthsInterests}
            placeholder="e.g., loves building, strong memory, kind to others, passionate about animals..."
            rows={4}
          />
          <TextArea
            label="What are your child's current challenges or areas for support?"
            value={currentChallenges}
            onChange={setCurrentChallenges}
            placeholder="e.g., reading comprehension, social interactions, emotional regulation..."
            rows={4}
          />
        </FormCard>

        <FormCard title="Feeling safe">
          <TextArea
            label="How does your child typically respond when frustrated, overwhelmed, or dysregulated?"
            value={dysregulationResponse}
            onChange={setDysregulationResponse}
            placeholder="e.g., shuts down, cries, runs, needs quiet time..."
            rows={4}
          />
          <TextArea
            label="What helps your child feel safe and regulated?"
            value={regulationStrategies}
            onChange={setRegulationStrategies}
            placeholder="e.g., movement breaks, quiet space, predictable routine, fidget tools..."
            rows={4}
          />
          <TextArea
            label="Are there any activities or situations we should avoid?"
            value={activitiesToAvoid}
            onChange={setActivitiesToAvoid}
            placeholder="e.g., loud group games, certain textures, competitive activities..."
            rows={4}
          />
        </FormCard>

        <SaveBar pending={isPending} disabled={false} error={error} />
      </form>
    </ApplyStepShell>
  );
}
