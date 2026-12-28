// Enrollment contracts 1, 2, 9 and the policies 10-12 — read-only Garden viewer. Each section card
// carries its own signature record, matched by section_id. Families who signed
// the original Community Agreement (2) can also read the 2026-2027 version (9).
import { GardenButton } from "@/components/garden";
import {
  CONTRACT_CONTENT,
  CONTRACT_INFO,
  CONTRACT_TITLES,
  CURRENT_AGREEMENT_ID,
  CURRENT_AGREEMENT_INTRO,
  CURRENT_AGREEMENT_REFERENCE,
  ORIGINAL_AGREEMENT_ID,
  RISKY_PLAY_ID,
  policyContentFor,
} from "@/features/forms/content/contract";
import { bySection, fetchSignatures, MissingParamsError, type SignatureRow } from "@/features/forms/formsUtils";
import {
  FormCard,
  FormDetailScreen,
  FormEmpty,
  FormInfoCard,
  InfoRow,
  LegalSection,
  SignatureRecord,
} from "@/features/forms/garden/FormParts";
import { useFormDetail } from "@/features/forms/useFormDetail";
import { useHideTabBar } from "@/features/forms/useHideTabBar";
import { useLocalSearchParams } from "expo-router";
import { Fragment, useState } from "react";

/** The 2026-2027 agreement to read, without signature records. */
function UpdatedAgreement({ onEmail }: { onEmail: (email: string) => void }) {
  const [open, setOpen] = useState(false);
  const sections = CONTRACT_CONTENT[CURRENT_AGREEMENT_ID];
  const blocks = [
    ...CURRENT_AGREEMENT_INTRO,
    ...sections.slice(0, -1),
    ...CURRENT_AGREEMENT_REFERENCE,
    ...sections.slice(-1),
  ];
  return (
    <>
      <FormInfoCard icon="information-circle-outline">
        Updated 2026-2027 version. Not signed. For your reference only, there&apos;s nothing you need to do.
      </FormInfoCard>
      <GardenButton
        label={open ? "Hide the updated version" : "Read the updated version"}
        tone="outline"
        fullWidth
        onPress={() => setOpen((o) => !o)}
      />
      {open
        ? blocks.map((b) => <LegalSection key={b.heading} title={b.heading} section={b} onEmail={onEmail} />)
        : null}
    </>
  );
}

/** A policy read in full and signed once at the end. */
function PolicyBody({
  policy,
  sigMap,
  onEmail,
}: {
  policy: NonNullable<ReturnType<typeof policyContentFor>>;
  sigMap: Record<number, SignatureRow>;
  onEmail: (email: string) => void;
}) {
  const { childPromise } = policy;
  return (
    <>
      <LegalSection section={{ paragraphs: policy.intro }} onEmail={onEmail} />
      {policy.sections.map((s) => (
        <LegalSection key={s.heading} title={s.heading} section={s} onEmail={onEmail} />
      ))}
      {childPromise ? (
        <LegalSection title={childPromise.heading} section={childPromise} onEmail={onEmail}>
          {/* The child's name is optional, so a missing one isn't shown as unsigned. */}
          {sigMap[2] ? <SignatureRecord sig={sigMap[2]} /> : null}
        </LegalSection>
      ) : null}
      <LegalSection title={policy.acknowledgment.heading} section={policy.acknowledgment} onEmail={onEmail}>
        {policy.question ? <InfoRow label={policy.question} value={sigMap[1]?.response} /> : null}
        <SignatureRecord sig={sigMap[1]} />
      </LegalSection>
      {policy.sources ? <LegalSection title="Sources" section={{ paragraphs: policy.sources }} /> : null}
    </>
  );
}

export default function ContractScreen() {
  const { studentId, userId, contractId } = useLocalSearchParams<{
    studentId: string;
    userId: string;
    contractId: string;
  }>();
  useHideTabBar();

  const contractNum = Number(contractId);
  const validContract = !!contractId && Number.isFinite(contractNum);
  const sections = CONTRACT_CONTENT[contractNum];
  const policy = policyContentFor(contractNum);
  const title = policy?.title ?? CONTRACT_TITLES[contractNum] ?? `Contract #${contractId ?? ""}`;

  const detail = useFormDetail(
    studentId && userId && validContract ? `${userId}:${studentId}:${contractNum}` : null,
    async () => {
      if (!studentId || !userId || !validContract) throw new MissingParamsError();
      return fetchSignatures(studentId, userId, contractNum, { withResponse: contractNum === RISKY_PLAY_ID });
    },
    "parent-forms-contract",
  );

  return (
    <FormDetailScreen title={title} detail={detail} skeletonCards={2}>
      {(signatures, fb) => {
        const sigMap = bySection(signatures);
        if (policy) return <PolicyBody policy={policy} sigMap={sigMap} onEmail={fb.openEmail} />;
        if (sections) {
          return (
            <>
              <FormInfoCard icon="document-text-outline">{CONTRACT_INFO}</FormInfoCard>
              {contractNum === CURRENT_AGREEMENT_ID
                ? CURRENT_AGREEMENT_INTRO.map((b) => (
                    <LegalSection key={b.heading} title={b.heading} section={b} onEmail={fb.openEmail} />
                  ))
                : null}
              {sections.map((section, idx) => {
                const sectionNum = idx + 1;
                return (
                  <Fragment key={sectionNum}>
                    {contractNum === CURRENT_AGREEMENT_ID && sectionNum === sections.length
                      ? CURRENT_AGREEMENT_REFERENCE.map((b) => (
                          <LegalSection key={b.heading} title={b.heading} section={b} onEmail={fb.openEmail} />
                        ))
                      : null}
                    <LegalSection
                      title={`Section ${sectionNum} — ${section.heading}`}
                      section={section}
                      onEmail={fb.openEmail}
                    >
                      <SignatureRecord sig={sigMap[sectionNum]} />
                    </LegalSection>
                  </Fragment>
                );
              })}
              {contractNum === ORIGINAL_AGREEMENT_ID ? <UpdatedAgreement onEmail={fb.openEmail} /> : null}
            </>
          );
        }
        // Fallback for unknown contract IDs: signature-only display
        if (signatures.length === 0) {
          return <FormEmpty title="No signature records found for this contract." body="" />;
        }
        return (
          <>
            {signatures.map((sig) => (
              <FormCard key={sig.id} title={`Section ${sig.section_id}`}>
                <SignatureRecord sig={sig} />
              </FormCard>
            ))}
          </>
        );
      }}
    </FormDetailScreen>
  );
}
