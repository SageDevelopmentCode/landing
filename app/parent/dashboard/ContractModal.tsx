"use client";

import { Fragment, useRef, useState } from "react";
import GardenSheet from "./garden/EnrollmentSheet";
import SignatureBlock from "@/app/parent/_garden/SignatureBlock";
import { CheckIcon } from "@/app/parent/_garden/ui";
import { CONTRACT_1_SECTIONS, CONTRACT_2_SECTIONS } from "./contractContent";
import {
  COMMUNITY_AGREEMENT_2026_INTRO,
  COMMUNITY_AGREEMENT_2026_SECTIONS,
  COMMUNITY_AGREEMENT_2026_STAFF,
  COMMUNITY_AGREEMENT_2026_TERM,
} from "./communityAgreement2026";
import { CONTRACT_2_ID, CONTRACT_9_ID } from "@/app/types/enrollment-signatures";
import type { SignatureMap, EnrollmentSignature } from "@/app/types/enrollment-signatures";
import { AgreementBody, SheetStep, SigningFooter, UnsignedBlock, signedLabel, stripNumber, useScrollToSection } from "./garden/sheetParts";

interface ContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  contractId: number;
  studentId: string;
  parentName: string;
  existingSignatures: SignatureMap;
  onSignaturesSaved: (updatedMap: SignatureMap) => void;
  readOnly?: boolean;
  /** Admin "view as parent": signing shows the Preview toast instead of saving. */
  readOnlyPreview?: boolean;
}

const sectionDomId = (contractId: number, sectionId: number) => `contract-${contractId}-sec-${sectionId}`;

const STAFF_NOTE = "For staff. No signature needed from families.";

/** The 2026-2027 Community Agreement to read, shown to families who signed the original. */
function UpdatedAgreementReference() {
  const lastSection = COMMUNITY_AGREEMENT_2026_SECTIONS.length - 1;
  return (
    <details className="group rounded-[24px] bg-[var(--sf-sky)]/40 px-5 py-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-[14px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-base font-extrabold leading-tight text-[var(--sf-ink)]">Updated 2026-2027 version</span>
          <span className="mt-1 block text-sm font-bold text-[var(--sf-soft)]">
            Not signed. For your reference only, there&apos;s nothing you need to do.
          </span>
        </span>
        <span className="shrink-0 text-sm font-extrabold text-[var(--sf-sage-deep)]" aria-hidden="true">
          <span className="group-open:hidden">Read</span>
          <span className="hidden group-open:inline">Hide</span>
        </span>
      </summary>
      <div className="flex flex-col gap-8 pb-2 pt-6">
        {COMMUNITY_AGREEMENT_2026_INTRO.map((b) => (
          <UnsignedBlock key={b.title} block={b} plain />
        ))}
        {COMMUNITY_AGREEMENT_2026_SECTIONS.map((s, i) => (
          <Fragment key={s.id}>
            {i === lastSection ? (
              <>
                <UnsignedBlock block={COMMUNITY_AGREEMENT_2026_STAFF} plain />
                <UnsignedBlock block={COMMUNITY_AGREEMENT_2026_TERM} plain />
              </>
            ) : null}
            <UnsignedBlock block={s} plain />
          </Fragment>
        ))}
      </div>
    </details>
  );
}

/** Contracts 1, 2 and 9: long legal text, one typed signature per section. */
export default function ContractModal({
  isOpen,
  onClose,
  contractId,
  studentId,
  parentName,
  existingSignatures,
  onSignaturesSaved,
  readOnly: readOnlyProp,
  readOnlyPreview,
}: ContractModalProps) {
  // The original Community Agreement is only opened by families who already signed all of
  // it. It stays as signed, so a later edit can't put a new date on the old wording.
  const isOriginalAgreement = contractId === CONTRACT_2_ID;
  const isCurrentAgreement = contractId === CONTRACT_9_ID;
  const readOnly = readOnlyProp || isOriginalAgreement;
  const [localSigs, setLocalSigs] = useState<SignatureMap>(existingSignatures);
  const bodyRef = useRef<HTMLDivElement>(null);
  const scrollTo = useScrollToSection(bodyRef);

  const sections = isCurrentAgreement ? COMMUNITY_AGREEMENT_2026_SECTIONS : isOriginalAgreement ? CONTRACT_2_SECTIONS : CONTRACT_1_SECTIONS;
  const contractTitle =
    isOriginalAgreement || isCurrentAgreement
      ? "Community Agreement for Families and Staff"
      : "Program Description, Parent Responsibilities & Key Policies";

  const isSigned = (sectionId: number) => !!localSigs[`${contractId}-${sectionId}`];
  const totalSections = sections.length;
  const signedCount = sections.filter((s) => isSigned(s.id)).length;
  const firstUnsigned = (after?: number) => {
    const startIdx = after === undefined ? 0 : sections.findIndex((s) => s.id === after) + 1;
    return [...sections.slice(startIdx), ...sections.slice(0, startIdx)].find((s) => !isSigned(s.id)) ?? null;
  };

  const handleSectionSaved = (sectionId: number, sig: EnrollmentSignature) => {
    const key = `${contractId}-${sectionId}`;
    const updated = { ...localSigs, [key]: sig };
    setLocalSigs(updated);
    onSignaturesSaved(updated);
    // Carry the parent straight on to the next section that still needs a signature.
    const startIdx = sections.findIndex((s) => s.id === sectionId) + 1;
    const next = [...sections.slice(startIdx), ...sections.slice(0, startIdx)].find((s) => !updated[`${contractId}-${s.id}`]);
    if (next) window.setTimeout(() => scrollTo(sectionDomId(contractId, next.id)), 250);
  };

  const jumpList = (
    <nav aria-label="Jump to a section">
      <ol className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 scrollbar-hide sm:-mx-6 sm:px-6">
        {sections.map((s, i) => {
          const done = isSigned(s.id);
          return (
            <li key={s.id} className="shrink-0">
              <button
                type="button"
                onClick={() => scrollTo(sectionDomId(contractId, s.id))}
                aria-label={`Section ${i + 1}: ${stripNumber(s.title)}${done ? " (signed)" : " (not signed)"}`}
                className={`flex h-11 min-w-11 items-center justify-center gap-1 rounded-full px-3 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
                  done
                    ? "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]"
                    : "bg-white text-[var(--sf-ink)] ring-1 ring-[var(--sf-ink)]/10 hover:bg-[var(--sf-butter)]/60"
                }`}
              >
                {done ? <CheckIcon className="h-3 w-3" /> : null}
                {i + 1}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );

  return (
    <GardenSheet
      open={isOpen}
      onClose={onClose}
      size="wide"
      bodyRef={bodyRef}
      icon={isOriginalAgreement || isCurrentAgreement ? "🤝" : "📜"}
      title={contractTitle}
      note={signedLabel(signedCount, totalSections)}
      toolbar={jumpList}
      footer={
        <SigningFooter
          total={totalSections}
          signed={signedCount}
          readOnly={readOnly}
          onClose={onClose}
          onNext={() => {
            const next = firstUnsigned();
            if (next) scrollTo(sectionDomId(contractId, next.id));
          }}
        />
      }
    >
      <div className="flex flex-col gap-10 pt-2">
        {isCurrentAgreement ? COMMUNITY_AGREEMENT_2026_INTRO.map((b) => <UnsignedBlock key={b.title} block={b} />) : null}
        {sections.map((section, i) => (
          <Fragment key={section.id}>
            {isCurrentAgreement && i === sections.length - 1 ? (
              <>
                <UnsignedBlock block={COMMUNITY_AGREEMENT_2026_STAFF} note={STAFF_NOTE} />
                <UnsignedBlock block={COMMUNITY_AGREEMENT_2026_TERM} />
              </>
            ) : null}
            <SheetStep n={i + 1} title={stripNumber(section.title)} done={isSigned(section.id)} id={sectionDomId(contractId, section.id)}>
              <AgreementBody block={section} />
              <SignatureBlock
                sectionId={section.id}
                contractId={contractId}
                studentId={studentId}
                parentName={parentName}
                existingSig={localSigs[`${contractId}-${section.id}`]}
                onSectionSaved={handleSectionSaved}
                readOnly={readOnly}
                readOnlyPreview={readOnlyPreview}
                label={`Section ${i + 1} of ${totalSections}`}
              />
            </SheetStep>
          </Fragment>
        ))}
        {isOriginalAgreement ? <UpdatedAgreementReference /> : null}
      </div>
    </GardenSheet>
  );
}
