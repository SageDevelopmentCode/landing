"use client";

import { useState } from "react";
import ApplyStepShell, { APPLY_STEP_LABELS } from "@/app/apply/_garden/ApplyStepShell";
import { ChoiceGroup, FollowUp, FormCard, Hint, Label, LabelNote, SaveBar, inputCls } from "@/app/apply/_garden/fields";
import { SelectField, TextArea, TextField } from "@/app/parent/_garden/fields";
import { saveApplicationStep1 } from "@/app/actions/saveApplicationStep1";
import { childAgeFor } from "@/app/apply/childAge";
import { useSaveStep } from "@/app/apply/useSaveStep";
import {
  PROGRAM_OPTIONS,
  DROP_IN_PROGRAM_OPTIONS,
  withCurrentOption,
  SUMMER_27_SY_27_28,
  type ProgramValue,
  type DropInProgramValue,
} from "@/app/lib/application-programs";

const gradeOptions = [
  "Pre-K",
  "Kindergarten",
  "1st Grade",
  "2nd Grade",
  "3rd Grade",
  "4th Grade",
  "5th Grade",
  "6th Grade",
  "7th Grade",
  "8th Grade",
  "9th Grade",
  "10th Grade",
  "11th Grade",
  "12th Grade",
];

const YES_NO: { value: "yes" | "no"; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

type InitialData = {
  program?: string | null;
  child_legal_name?: string | null;
  preferred_name?: string | null;
  dob_month?: string | null;
  dob_day?: string | null;
  dob_year?: string | null;
  child_age?: number | null;
  child_grade?: string | null;
  drop_in_program?: string | null;
  address_street?: string | null;
  address_city?: string | null;
  address_state?: string | null;
  address_zip?: string | null;
  is_homeschooled?: string | null;
  homeschool_explanation?: string | null;
  previous_schools?: string | null;
  previous_schools_list?: string | null;
  special_interests?: string | null;
} | null;

export default function Step1Form({
  initialData,
  applicationId,
  refCode,
}: {
  initialData: InitialData;
  applicationId: string | null;
  refCode?: string | null;
}) {
  const d = initialData;
  const [program, setProgram] = useState<ProgramValue | "">(
    (d?.program as ProgramValue | null | undefined) ?? "",
  );
  const [dropInProgram, setDropInProgram] = useState<DropInProgramValue | "">(
    (d?.drop_in_program as DropInProgramValue | null | undefined) ?? "",
  );

  // Legacy values (e.g. Summer 2026) are no longer offered, but if a saved
  // draft still has one, keep it visible so the selection isn't silently lost.
  const programOptions = withCurrentOption(PROGRAM_OPTIONS, program);
  const dropInOptions = withCurrentOption(DROP_IN_PROGRAM_OPTIONS, dropInProgram);
  const [childLegalName, setChildLegalName] = useState(
    d?.child_legal_name ?? "",
  );
  const [preferredName, setPreferredName] = useState(d?.preferred_name ?? "");
  const [dobMonth, setDobMonth] = useState(d?.dob_month ?? "");
  const [dobDay, setDobDay] = useState(d?.dob_day ?? "");
  const [dobYear, setDobYear] = useState(d?.dob_year ?? "");
  const [childGrade, setChildGrade] = useState(d?.child_grade ?? "");
  const [addressStreet, setAddressStreet] = useState(d?.address_street ?? "");
  const [addressCity, setAddressCity] = useState(d?.address_city ?? "");
  const [addressState, setAddressState] = useState(d?.address_state ?? "");
  const [addressZip, setAddressZip] = useState(d?.address_zip ?? "");
  const [isHomeschooled, setIsHomeschooled] = useState<"yes" | "no" | "">(
    (d?.is_homeschooled as "yes" | "no") ?? "",
  );
  const [homeschoolExplanation, setHomeschoolExplanation] = useState(
    d?.homeschool_explanation ?? "",
  );
  const [previousSchools, setPreviousSchools] = useState<"yes" | "no" | "">(
    (d?.previous_schools as "yes" | "no") ?? "",
  );
  const [previousSchoolsList, setPreviousSchoolsList] = useState(
    d?.previous_schools_list ?? "",
  );
  const [specialInterests, setSpecialInterests] = useState(
    d?.special_interests ?? "",
  );
  const { error, setError, isPending, save } = useSaveStep("Step 1");

  // Worked out from the date of birth, so there is no age for families to type (or mistype).
  const childAge = childAgeFor({ month: dobMonth, day: dobDay, year: dobYear }, program, dropInProgram);
  const dobInvalid = childAge.state === "invalid";

  // Each answer still needed, in page order, so the disabled button can say what's left.
  const missing = [
    program === "" && "Program",
    program === "homeschool_drop_in" && dropInProgram === "" && "Drop-in program",
    childLegalName.trim() === "" && "Child's legal name",
    (dobMonth === "" || dobDay === "" || dobYear === "" || childAge.state !== "ok") && "Date of birth",
    childGrade === "" && "Grade level",
    addressStreet.trim() === "" && "Street address",
    addressCity.trim() === "" && "City",
    addressState === "" && "State",
    addressZip === "" && "Zip",
    isHomeschooled === "" && "Educated at home?",
    isHomeschooled === "no" && homeschoolExplanation.trim() === "" && "Where your child goes to school now",
    previousSchools === "" && "Previously attended schools?",
    previousSchools === "yes" && previousSchoolsList.trim() === "" && "Previous schools and dates",
  ].filter((m): m is string => typeof m === "string");
  const isFormValid = missing.length === 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (dobInvalid) {
      setError(childAge.message);
      document.getElementById("dob-month")?.focus();
      return;
    }
    save(() =>
      saveApplicationStep1({
        program,
        childLegalName,
        preferredName,
        dobMonth,
        dobDay,
        dobYear,
        childAge: childAge.state === "ok" ? String(childAge.age) : "",
        childGrade,
        addressStreet,
        addressCity,
        addressState,
        addressZip,
        isHomeschooled,
        homeschoolExplanation,
        previousSchools,
        previousSchoolsList,
        specialInterests,
        dropInProgram,
        applicationId,
        refCode: refCode ?? null,
      }),
    );
  };

  return (
    <ApplyStepShell
      step={1}
      total={5}
      stepLabels={APPLY_STEP_LABELS}
      tint="mint"
      photo={{ src: "/assets/ImageThirteen.jpg", alt: "Two children in raincoats exploring tall grass and wildflowers" }}
      panelTitle="Tell us about your child."
      panelNote="This helps us understand your family's needs and find the right fit for your child."
      backHref="/apply/dashboard"
      title="Your child's details"
      subtitle="Fill in the information below to continue your application."
    >
      <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
        <FormCard title="Program">
          <div>
            <ChoiceGroup
              legend="Program Interest"
              options={programOptions}
              value={program}
              onChange={(v) => setProgram(v as typeof program)}
              columns={1}
            />
            {program === SUMMER_27_SY_27_28 && (
              <Hint>
                &ldquo;Both&rdquo; covers Summer 2027 and next year&apos;s school year (2027-2028), not the current 2026-2027
                school year.
              </Hint>
            )}
          </div>
          {program === "homeschool_drop_in" && (
            <div>
              <ChoiceGroup
                legend="Which program(s) are you interested in dropping in for?"
                options={dropInOptions}
                value={dropInProgram}
                onChange={(v) => setDropInProgram(v as typeof dropInProgram)}
                columns={1}
              />
              <Hint>
                &ldquo;Both&rdquo; covers Summer 2027 and next year&apos;s school year (2027-2028), not the current 2026-2027
                school year.
              </Hint>
            </div>
          )}
        </FormCard>

        <FormCard title="About your child">
          <TextField label="Child's Full Legal Name" value={childLegalName} onChange={setChildLegalName} placeholder="Alex Smith" autoComplete="off" />
          <div>
            <Label htmlFor="preferred-name">
              Preferred Name<LabelNote>(if different)</LabelNote>
            </Label>
            <input id="preferred-name" type="text" value={preferredName} onChange={(e) => setPreferredName(e.target.value)} placeholder="Alex" className={inputCls} />
          </div>

          <fieldset aria-describedby={dobInvalid ? "dob-error" : undefined}>
            <legend className="mb-1.5 text-sm font-extrabold text-[var(--sf-ink)]">Date of Birth</legend>
            <div className="flex items-center gap-2">
              <input
                type="text"
                id="dob-month"
                inputMode="numeric"
                aria-label="Birth month (MM)"
                value={dobMonth}
                aria-invalid={dobInvalid}
                onChange={(e) => setDobMonth(e.target.value.replace(/\D/g, "").slice(0, 2))}
                placeholder="MM"
                maxLength={2}
                className={`${inputCls} !w-[4.5rem] text-center`}
              />
              <span className="font-extrabold text-[var(--sf-soft)]/60" aria-hidden="true">/</span>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Birth day (DD)"
                value={dobDay}
                aria-invalid={dobInvalid}
                onChange={(e) => setDobDay(e.target.value.replace(/\D/g, "").slice(0, 2))}
                placeholder="DD"
                maxLength={2}
                className={`${inputCls} !w-[4.5rem] text-center`}
              />
              <span className="font-extrabold text-[var(--sf-soft)]/60" aria-hidden="true">/</span>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Birth year (YYYY)"
                value={dobYear}
                aria-invalid={dobInvalid}
                onChange={(e) => setDobYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="YYYY"
                maxLength={4}
                className={`${inputCls} !w-24 text-center`}
              />
            </div>
            {dobInvalid && (
              <p id="dob-error" className="mt-1.5 flex items-start gap-1.5 text-[13px] font-bold text-[var(--sf-coral-deep)]">
                <span aria-hidden="true">⚠</span>
                <span>{childAge.message}</span>
              </p>
            )}
          </fieldset>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <p id="child-age-label" className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
                Age<LabelNote>(as of start date)</LabelNote>
              </p>
              <output
                id="child-age"
                aria-labelledby="child-age-label"
                className="flex min-h-12 items-center rounded-[16px] bg-[var(--sf-mint)]/50 px-4 text-[15px] font-extrabold text-[var(--sf-ink)]"
              >
                {childAge.state === "ok" ? childAge.age : "—"}
              </output>
              <Hint>Filled in from the date of birth.</Hint>
            </div>
            <SelectField
              label="Grade Level"
              value={childGrade}
              onChange={setChildGrade}
              placeholder="Select grade"
              options={gradeOptions.map((g) => ({ value: g, label: g }))}
            />
          </div>
        </FormCard>

        <FormCard title="Primary Home Address">
          <div className="flex flex-col gap-2.5">
            <input
              type="text"
              aria-label="Street Address"
              autoComplete="street-address"
              value={addressStreet}
              onChange={(e) => setAddressStreet(e.target.value)}
              placeholder="Street Address"
              className={inputCls}
            />
            <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_6rem] gap-2.5">
              <input
                type="text"
                aria-label="City"
                autoComplete="address-level2"
                value={addressCity}
                onChange={(e) => setAddressCity(e.target.value)}
                placeholder="City"
                className={inputCls}
              />
              <input
                type="text"
                aria-label="State"
                autoComplete="address-level1"
                value={addressState}
                onChange={(e) => setAddressState(e.target.value.slice(0, 2).toUpperCase())}
                placeholder="ST"
                maxLength={2}
                className={`${inputCls} text-center`}
              />
              <input
                type="text"
                inputMode="numeric"
                aria-label="Zip"
                autoComplete="postal-code"
                value={addressZip}
                onChange={(e) => setAddressZip(e.target.value.replace(/\D/g, "").slice(0, 5))}
                placeholder="Zip"
                maxLength={5}
                className={inputCls}
              />
            </div>
          </div>
        </FormCard>

        <FormCard title="Schooling">
          <div>
            <ChoiceGroup
              legend="Is your child currently being educated at home?"
              options={YES_NO}
              value={isHomeschooled}
              onChange={setIsHomeschooled}
            />
            {isHomeschooled === "no" && (
              <FollowUp
                label="Where does your child go to school now?"
                value={homeschoolExplanation}
                onChange={setHomeschoolExplanation}
                placeholder="Please explain current educational arrangement"
              />
            )}
          </div>
          <div>
            <ChoiceGroup
              legend="Has your child previously attended any learning communities, microschools, or schools?"
              options={YES_NO}
              value={previousSchools}
              onChange={setPreviousSchools}
            />
            {previousSchools === "yes" && (
              <FollowUp
                label="Previous schools and approximate dates"
                value={previousSchoolsList}
                onChange={setPreviousSchoolsList}
                placeholder="List name(s) and approximate dates"
              />
            )}
          </div>
          <TextArea
            label="Special Learning Needs or Interests"
            optional
            value={specialInterests}
            onChange={setSpecialInterests}
            placeholder="e.g. dyslexia, loves science, needs extra math support..."
          />
        </FormCard>

        <SaveBar
          pending={isPending}
          disabled={!isFormValid}
          missing={missing}
          error={error}
          note={
            <>
              Applying for more than one child? Complete this application first — you&apos;ll be able to start another one once
              you&apos;re done.
            </>
          }
        />
      </form>
    </ApplyStepShell>
  );
}
