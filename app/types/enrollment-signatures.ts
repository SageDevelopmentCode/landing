export interface EnrollmentSignature {
  id: string;
  parent_id: string;
  student_id: string;
  contract_id: number;
  section_id: number;
  printed_name: string;
  signature: string;
  /** Answer typed on the form, when it asks a question (Risky Play). */
  response?: string | null;
  signed_at: string;
  created_at: string;
}

// Keyed as `${contract_id}-${section_id}`
export type SignatureMap = Record<string, EnrollmentSignature>;
// Keyed by student_id
export type StudentSignatureMap = Record<string, SignatureMap>;

export const CONTRACT_1_ID = 1;
export const CONTRACT_1_TOTAL_SECTIONS = 13;

/** Community Agreement, original version. Families who signed it stay complete; new families sign contract 9. */
export const CONTRACT_2_ID = 2;
export const CONTRACT_2_TOTAL_SECTIONS = 4;

export const CONTRACT_3_ID = 3;
export const CONTRACT_3_TOTAL_SECTIONS = 3;
/** Health Form topical-products policy: the original wording, and the 2026-2027 wording new families sign. */
export const TOPICAL_ORIGINAL_SECTION_ID = 2;
export const TOPICAL_2026_SECTION_ID = 6; // 4 and 5 exist in early data

export const CONTRACT_4_ID = 4;
export const CONTRACT_4_TOTAL_SECTIONS = 1;

export const CONTRACT_5_ID = 5;
export const CONTRACT_5_TOTAL_SECTIONS = 2; // section_id=1: initials, section_id=2: final acknowledgment

export const CONTRACT_6_ID = 6;
export const CONTRACT_6_TOTAL_SECTIONS = 1; // single signature at bottom

export const CONTRACT_7_ID = 7;
export const CONTRACT_7_TOTAL_SECTIONS = 1; // single signature at the bottom

export const CONTRACT_8_ID = 8;
export const CONTRACT_8_TOTAL_SECTIONS = 1;

/** Community Agreement, 2026-2027 version. */
export const CONTRACT_9_ID = 9;
export const CONTRACT_9_TOTAL_SECTIONS = 8;

/** Anti-Bullying and Behavior Escalation Policy. */
export const CONTRACT_10_ID = 10;
export const CONTRACT_10_TOTAL_SECTIONS = 1;

/** Zero Tolerance Behavior Acknowledgment. */
export const CONTRACT_11_ID = 11;
export const CONTRACT_11_TOTAL_SECTIONS = 1;
/** The child's own name under "My Safe Body Promise". Optional, so it isn't in the total. */
export const CONTRACT_11_CHILD_SECTION_ID = 2;

/** Risky Play Acknowledgment. The signature row also stores the health answer in `response`. */
export const CONTRACT_12_ID = 12;
export const CONTRACT_12_TOTAL_SECTIONS = 1;

/** Policies added for 2026-2027. Required for new families, optional for existing ones. */
const NEW_POLICY_IDS: readonly number[] = [CONTRACT_10_ID, CONTRACT_11_ID, CONTRACT_12_ID];

/** Any map keyed `${contract_id}-${section_id}` whose signed entries are truthy. */
type SignedLookup = Record<string, unknown>;

/**
 * Signatures only store a contract and section number, so reworded legal copy gets a
 * new number. A signature under the new number also satisfies the original section.
 */
const REPLACED_BY: Record<string, string> = {
  [`${CONTRACT_3_ID}-${TOPICAL_ORIGINAL_SECTION_ID}`]: `${CONTRACT_3_ID}-${TOPICAL_2026_SECTION_ID}`,
};

function isSectionSigned(map: SignedLookup, contractId: number, sectionId: number): boolean {
  const key = `${contractId}-${sectionId}`;
  return !!map[key] || (key in REPLACED_BY && !!map[REPLACED_BY[key]]);
}

/** How many of a contract's required sections are signed. */
export function countSignedSections(map: SignedLookup, contractId: number, totalSections: number): number {
  let signed = 0;
  for (let i = 1; i <= totalSections; i++) if (isSectionSigned(map, contractId, i)) signed++;
  return signed;
}

export function isContractComplete(map: SignedLookup, contractId: number, totalSections: number): boolean {
  return countSignedSections(map, contractId, totalSections) === totalSections;
}

export type ContractVersion = { contractId: number; totalSections: number };

/**
 * Which Community Agreement applies to a child: the original if it was fully signed
 * (and the new one wasn't), otherwise the 2026-2027 version.
 */
export function communityAgreementFor(map: SignedLookup): ContractVersion {
  const originalSigned = isContractComplete(map, CONTRACT_2_ID, CONTRACT_2_TOTAL_SECTIONS);
  const updatedSigned = isContractComplete(map, CONTRACT_9_ID, CONTRACT_9_TOTAL_SECTIONS);
  return originalSigned && !updatedSigned
    ? { contractId: CONTRACT_2_ID, totalSections: CONTRACT_2_TOTAL_SECTIONS }
    : { contractId: CONTRACT_9_ID, totalSections: CONTRACT_9_TOTAL_SECTIONS };
}

/** The version of a checklist contract that applies to a child. Only the Community Agreement has more than one. */
export function contractVersionFor(map: SignedLookup, contractId: number, totalSections: number): ContractVersion {
  return contractId === CONTRACT_9_ID ? communityAgreementFor(map) : { contractId, totalSections };
}

/**
 * Wording that was replaced for 2026-2027. Signatures saved before then still count, but
 * nobody can sign these any more: a new one would pass for an earlier family's.
 */
export function isRetiredSection(contractId: number, sectionId: number): boolean {
  return contractId === CONTRACT_2_ID || (contractId === CONTRACT_3_ID && sectionId === TOPICAL_ORIGINAL_SECTION_ID);
}

/** Which topical-products section a child's Health Form shows. */
export function topicalSectionFor(map: SignedLookup): number {
  const original = !!map[`${CONTRACT_3_ID}-${TOPICAL_ORIGINAL_SECTION_ID}`];
  const updated = !!map[`${CONTRACT_3_ID}-${TOPICAL_2026_SECTION_ID}`];
  return original && !updated ? TOPICAL_ORIGINAL_SECTION_ID : TOPICAL_2026_SECTION_ID;
}

/**
 * Whether a child's family must sign the 2026-2027 policies. Families who already signed
 * the original Community Agreement enrolled before the policies existed, so they don't.
 */
export function newPoliciesRequired(map: SignedLookup): boolean {
  return !isContractComplete(map, CONTRACT_2_ID, CONTRACT_2_TOTAL_SECTIONS);
}

/** A 2026-2027 policy this child's family may read and sign, but doesn't need to. */
export function isOptionalNewPolicy(contractId: number | undefined, map: SignedLookup): boolean {
  return contractId !== undefined && NEW_POLICY_IDS.includes(contractId) && !newPoliciesRequired(map);
}

/** Whether a checklist step must be done before this child can be enrolled. */
export function isStepRequired(step: { required: boolean; contractId?: number }, map: SignedLookup): boolean {
  return step.required && !isOptionalNewPolicy(step.contractId, map);
}
