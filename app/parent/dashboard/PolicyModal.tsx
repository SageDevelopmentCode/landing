"use client";

import { useRef, useState } from "react";
import type { EnrollmentSignature, SignatureMap } from "@/app/types/enrollment-signatures";
import { CONTRACT_11_CHILD_SECTION_ID } from "@/app/types/enrollment-signatures";
import SignatureBlock from "@/app/parent/_garden/SignatureBlock";
import { cardBase } from "@/app/parent/_garden/ui";
import GardenSheet from "./garden/EnrollmentSheet";
import { AgreementBody, FactsCard, LegalText, SigningFooter, UnsignedBlock, signedLabel, useScrollToSection } from "./garden/sheetParts";
import { enrollmentPolicyFor } from "./enrollmentPolicies2026";

const ICONS: Record<number, string> = { 10: "🕊️", 11: "✋", 12: "🌳" };
const SIGN_ID = "policy-sign";

interface PolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  contractId: number;
  studentId: string;
  childName: string;
  parentName: string;
  existingSignatures: SignatureMap;
  onSectionSaved: (sig: EnrollmentSignature) => void;
  readOnly?: boolean;
  /** Admin "view as parent": signing shows the Preview toast instead of saving. */
  readOnlyPreview?: boolean;
}

/** Contracts 10, 11 and 12: a policy to read, then one parent signature at the end. */
export default function PolicyModal({
  isOpen,
  onClose,
  contractId,
  studentId,
  childName,
  parentName,
  existingSignatures,
  onSectionSaved,
  readOnly,
  readOnlyPreview,
}: PolicyModalProps) {
  const [localSigs, setLocalSigs] = useState<SignatureMap>(existingSignatures);
  const bodyRef = useRef<HTMLDivElement>(null);
  const scrollTo = useScrollToSection(bodyRef);

  const policy = enrollmentPolicyFor(contractId);
  if (!policy) return null;

  const signature = localSigs[`${contractId}-1`];
  const childSignature = localSigs[`${contractId}-${CONTRACT_11_CHILD_SECTION_ID}`];
  const signedCount = signature ? 1 : 0;

  const handleSaved = (sectionId: number, sig: EnrollmentSignature) => {
    setLocalSigs((prev) => ({ ...prev, [`${contractId}-${sectionId}`]: sig }));
    onSectionSaved(sig);
  };

  return (
    <GardenSheet
      open={isOpen}
      onClose={onClose}
      size="wide"
      bodyRef={bodyRef}
      icon={ICONS[contractId] ?? "📄"}
      title={policy.title}
      note={`${childName} · ${signedLabel(signedCount, 1)}`}
      footer={<SigningFooter total={1} signed={signedCount} readOnly={readOnly} onClose={onClose} onNext={() => scrollTo(SIGN_ID)} />}
    >
      <div className="flex flex-col gap-10 pt-2">
        <LegalText>
          {policy.intro.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </LegalText>

        {policy.sections.map((section) => (
          <UnsignedBlock key={section.title} block={section} plain />
        ))}

        {policy.childPromise ? (
          <section aria-label={policy.childPromise.title} className="rounded-[24px] bg-[var(--sf-butter)]/45 px-5 py-5">
            <h3 className="text-base font-extrabold leading-tight text-[var(--sf-ink)]">
              {policy.childPromise.title} <span className="font-bold text-[var(--sf-soft)]">(optional)</span>
            </h3>
            <div className="mt-3">
              <AgreementBody block={policy.childPromise} />
            </div>
            <SignatureBlock
              sectionId={CONTRACT_11_CHILD_SECTION_ID}
              contractId={contractId}
              studentId={studentId}
              parentName={childName}
              existingSig={childSignature}
              onSectionSaved={handleSaved}
              readOnly={readOnly}
              readOnlyPreview={readOnlyPreview}
              label={policy.childPromise.title}
              prompt="Student signature"
              nameLabel="Student name"
              namePlaceholder="Your child's name"
            />
          </section>
        ) : null}

        <section id={SIGN_ID} aria-label={policy.acknowledgment.title} className={`${cardBase} scroll-mt-4 px-5 py-5`}>
          <h3 className="text-base font-extrabold leading-tight text-[var(--sf-ink)]">{policy.acknowledgment.title}</h3>
          <div className="mt-3 flex flex-col gap-4">
            <AgreementBody block={policy.acknowledgment} />
            <FactsCard rows={[{ label: "Student name", value: childName }]} />
          </div>
          <SignatureBlock
            sectionId={1}
            contractId={contractId}
            studentId={studentId}
            parentName={parentName}
            existingSig={signature}
            onSectionSaved={handleSaved}
            readOnly={readOnly}
            readOnlyPreview={readOnlyPreview}
            label={policy.title}
            prompt="Parent/Guardian signature"
            question={policy.question}
          />
        </section>

        {policy.sources ? (
          <section aria-label="Sources" className="text-xs font-semibold leading-relaxed text-[var(--sf-soft)]">
            <h3 className="mb-2 text-sm font-extrabold text-[var(--sf-ink)]">Sources</h3>
            <ul className="flex flex-col gap-2">
              {policy.sources.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </GardenSheet>
  );
}
