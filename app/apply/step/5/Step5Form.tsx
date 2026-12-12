"use client";

import { useId, useState } from "react";
import ApplyStepShell, { APPLY_STEP_LABELS } from "@/app/apply/_garden/ApplyStepShell";
import { FormCard, Label, LabelNote, SaveBar, inputCls } from "@/app/apply/_garden/fields";
import { CheckIcon, btnGhostSm } from "@/app/parent/_garden/ui";
import { Dancing_Script } from "next/font/google";
import { saveApplicationStep5 } from "@/app/actions/saveApplicationStep5";
import { useSaveStep } from "@/app/apply/useSaveStep";

const dancingScript = Dancing_Script({
  subsets: ["latin"],
  variable: "--font-dancing-script",
});

type InitialData = {
  g1_full_name?: string | null;
  g1_signature_name?: string | null;
  g1_signature?: string | null;
  g1_signature_date?: string | null;
  g2_full_name?: string | null;
  g2_signature_name?: string | null;
  g2_signature?: string | null;
  g2_signature_date?: string | null;
} | null;

const todayISO = new Date().toISOString().split("T")[0];

export default function Step5Form({
  initialData,
  applicationId,
}: {
  initialData: InitialData;
  applicationId: string | null;
}) {
  const d = initialData;
  const hasG2 = !!d?.g2_full_name;

  const [g1SignatureName, setG1SignatureName] = useState(
    d?.g1_signature_name ?? d?.g1_full_name ?? "",
  );
  const [g1Signature, setG1Signature] = useState(d?.g1_signature ?? "");
  const [g1SignatureDate] = useState(d?.g1_signature_date ?? todayISO);

  const [g2SignatureName, setG2SignatureName] = useState(
    d?.g2_signature_name ?? d?.g2_full_name ?? "",
  );
  const [g2Signature, setG2Signature] = useState(d?.g2_signature ?? "");
  const [g2SignatureDate] = useState(d?.g2_signature_date ?? todayISO);

  const { error, setError, isPending, save } = useSaveStep("Step 5");

  // Each answer still needed, so the disabled button can say what's left (editing a name clears its signature).
  const missing = [
    g1SignatureName.trim() === "" && "Guardian 1: Printed name",
    g1Signature.trim() === "" && "Guardian 1: Signature",
    hasG2 && g2SignatureName.trim() === "" && "Guardian 2: Printed name",
    hasG2 && g2Signature.trim() === "" && "Guardian 2: Signature",
  ].filter((m): m is string => typeof m === "string");
  const isFormValid = missing.length === 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!g1Signature.trim()) {
      setError("Guardian 1 signature is required.");
      return;
    }
    if (hasG2 && !g2Signature.trim()) {
      setError("Guardian 2 signature is required.");
      return;
    }

    save(() =>
      saveApplicationStep5({
        g1SignatureName,
        g1Signature,
        g1SignatureDate,
        g2SignatureName: hasG2 ? g2SignatureName : "",
        g2Signature: hasG2 ? g2Signature : "",
        g2SignatureDate: hasG2 ? g2SignatureDate : "",
        applicationId,
      }),
    );
  };

  return (
    <div className={dancingScript.variable}>
      <ApplyStepShell
        step={5}
        total={5}
        stepLabels={APPLY_STEP_LABELS}
        tint="butter"
        photo={{ src: "/assets/ImageTen.jpg", alt: "Three children with backpacks walking together on a forest path" }}
        panelTitle="Review and sign."
        panelNote="Please read the agreement below and sign to submit your application."
        backHref={applicationId ? `/apply/step/4?appId=${applicationId}` : "/apply/step/4"}
        title="Confirmation & Agreements"
        subtitle="Read the statements below, then sign to submit your application."
        wide
      >
        <section className="rounded-[28px] bg-[var(--sf-butter)]/35 p-5 ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-7">
          <h2 className="text-lg font-extrabold leading-tight">Section 8 — Confirmation and Initial Agreements</h2>
          <p className="mt-3 text-[15px] font-semibold text-[var(--sf-ink)]">By signing below, I confirm that:</p>
          <ul className="mt-3 flex flex-col gap-3 text-[15px] leading-relaxed text-[var(--sf-soft)]">
            <Agreement>
              The information provided in this application is true and complete to the best of my knowledge.
            </Agreement>
            <Agreement>
              Submitting this application does not guarantee enrollment. Sage Field School will review each application to
              determine fit and will contact families regarding next steps.
            </Agreement>
            <Agreement>
              If offered a place, enrollment is only finalized after completing all of the following:
              <ol className="mt-2 flex flex-col gap-1.5">
                {[
                  "Sign Enrollment Agreement",
                  "Sign Liability Waiver",
                  "Complete Medical & Emergency Authorization",
                  "Sign Policies Acknowledgment",
                  "Complete supplemental, required documents that may be provided",
                  "Pay registration/materials fee",
                ].map((step, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span
                      className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-[var(--sf-ink)] ring-1 ring-[var(--sf-ink)]/15"
                      aria-hidden="true"
                    >
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </Agreement>
            <Agreement>
              I agree to notify Sage Field School in writing if any information provided in this application changes prior to
              enrollment.
            </Agreement>
          </ul>
        </section>

        <form className="mt-6 flex flex-col gap-6" onSubmit={handleSubmit}>
          <SignatureBlock
            label="Guardian 1"
            printedName={g1SignatureName}
            onPrintedNameChange={setG1SignatureName}
            signature={g1Signature}
            onSignatureChange={setG1Signature}
            date={g1SignatureDate}
          />

          {hasG2 && (
            <SignatureBlock
              label="Guardian 2"
              printedName={g2SignatureName}
              onPrintedNameChange={setG2SignatureName}
              signature={g2Signature}
              onSignatureChange={setG2Signature}
              date={g2SignatureDate}
            />
          )}

          <SaveBar
            pending={isPending}
            disabled={!isFormValid}
            missing={missing}
            error={error}
            label="Submit Application"
            pendingLabel="Submitting..."
          />
        </form>
      </ApplyStepShell>
    </div>
  );
}

function Agreement({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <span className="mt-[9px] h-2 w-2 shrink-0 rounded-full bg-[var(--sf-sage)]" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </li>
  );
}

function formatSignedDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

function SignatureBlock({
  label,
  printedName,
  onPrintedNameChange,
  signature,
  onSignatureChange,
  date,
}: {
  label: string;
  printedName: string;
  onPrintedNameChange: (v: string) => void;
  signature: string;
  onSignatureChange: (v: string) => void;
  date: string;
}) {
  const nameId = useId();
  return (
    <FormCard title={`${label} Signature`}>
      <div>
        <Label htmlFor={nameId}>
          Full name<LabelNote>(print)</LabelNote>
        </Label>
        <input
          id={nameId}
          type="text"
          value={printedName}
          onChange={(e) => {
            onPrintedNameChange(e.target.value);
            // The signature always matches the printed name, so editing the name asks them to sign again.
            if (signature) onSignatureChange("");
          }}
          placeholder="Your full legal name"
          className={inputCls}
        />
      </div>

      <div>
        <p className="mb-1.5 text-sm font-extrabold text-[var(--sf-ink)]">Type your name to sign</p>
        {signature ? (
          <div className="flex items-center gap-3 rounded-[20px] bg-[var(--sf-mint)]/80 px-4 py-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sf-sage)] text-white" aria-hidden="true">
              <CheckIcon className="h-3.5 w-3.5" />
            </span>
            <p className="min-w-0 flex-1 truncate text-3xl leading-tight text-[var(--sf-ink)]" style={{ fontFamily: "var(--font-dancing-script)" }}>
              <span className="sr-only">Signed: </span>
              {signature}
            </p>
            <button type="button" onClick={() => onSignatureChange("")} className={btnGhostSm}>
              Clear
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onSignatureChange(printedName.trim())}
            disabled={!printedName.trim()}
            className="flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-[var(--sf-sage)]/60 bg-white text-base font-extrabold text-[var(--sf-sage-deep)] transition hover:bg-[var(--sf-mint)]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span aria-hidden="true">✍️</span> Click to sign
          </button>
        )}
      </div>

      <div>
        <p className="mb-1.5 text-sm font-extrabold text-[var(--sf-ink)]">Date</p>
        <p className="flex min-h-12 items-center rounded-[16px] bg-[var(--sf-ink)]/[0.04] px-4 text-[15px] font-semibold text-[var(--sf-soft)]">
          {formatSignedDate(date)}
        </p>
      </div>
    </FormCard>
  );
}
