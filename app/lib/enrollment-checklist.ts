import {
  CONTRACT_1_ID,
  CONTRACT_1_TOTAL_SECTIONS,
  CONTRACT_3_ID,
  CONTRACT_3_TOTAL_SECTIONS,
  CONTRACT_4_ID,
  CONTRACT_4_TOTAL_SECTIONS,
  CONTRACT_5_ID,
  CONTRACT_5_TOTAL_SECTIONS,
  CONTRACT_6_ID,
  CONTRACT_6_TOTAL_SECTIONS,
  CONTRACT_7_ID,
  CONTRACT_7_TOTAL_SECTIONS,
  CONTRACT_8_ID,
  CONTRACT_8_TOTAL_SECTIONS,
  CONTRACT_9_ID,
  CONTRACT_9_TOTAL_SECTIONS,
  CONTRACT_10_ID,
  CONTRACT_10_TOTAL_SECTIONS,
  CONTRACT_11_ID,
  CONTRACT_11_TOTAL_SECTIONS,
  CONTRACT_12_ID,
  CONTRACT_12_TOTAL_SECTIONS,
  contractVersionFor,
  isContractComplete,
  isOptionalNewPolicy,
  isStepRequired,
} from '@/app/types/enrollment-signatures'
import type { SignatureMap } from '@/app/types/enrollment-signatures'

export type EnrollmentChecklistItemMeta = {
  id: number
  title: string
  subtitle: string
  required: boolean
  isContract: boolean
  contractId?: number
  contractSections?: number
}

export const ENROLLMENT_CHECKLIST_ITEMS: EnrollmentChecklistItemMeta[] = [
  {
    id: 1,
    title: 'Program Description, Parent Responsibilities, and Key Policies',
    subtitle: 'Review and sign the program contract',
    required: true,
    isContract: true,
    contractId: CONTRACT_1_ID,
    contractSections: CONTRACT_1_TOTAL_SECTIONS,
  },
  {
    id: 2,
    title: 'Community Agreement for Families and Staff',
    subtitle: 'Review and sign the community agreement',
    required: true,
    isContract: true,
    contractId: CONTRACT_9_ID,
    contractSections: CONTRACT_9_TOTAL_SECTIONS,
  },
  {
    id: 11,
    title: 'Anti-Bullying and Behavior Escalation Policy',
    subtitle: 'Review and sign the anti-bullying policy',
    required: true,
    isContract: true,
    contractId: CONTRACT_10_ID,
    contractSections: CONTRACT_10_TOTAL_SECTIONS,
  },
  {
    id: 12,
    title: 'Zero Tolerance Behavior Acknowledgment',
    subtitle: 'Read with your child, then sign',
    required: true,
    isContract: true,
    contractId: CONTRACT_11_ID,
    contractSections: CONTRACT_11_TOTAL_SECTIONS,
  },
  {
    id: 3,
    title: 'Emergency Contact, Health, and Immunization Form',
    subtitle: 'Complete and sign the health and emergency form',
    required: true,
    isContract: true,
    contractId: CONTRACT_3_ID,
    contractSections: CONTRACT_3_TOTAL_SECTIONS,
  },
  {
    id: 4,
    title: 'Emergency Medication Plan on File',
    subtitle: 'Submit if your child requires emergency medication',
    required: false,
    isContract: true,
    contractId: CONTRACT_4_ID,
    contractSections: CONTRACT_4_TOTAL_SECTIONS,
  },
  {
    id: 5,
    title: 'Submit Proof of Immunizations',
    subtitle: 'Upload current immunization records',
    required: true,
    isContract: false,
  },
  {
    id: 10,
    title: 'Health Information Form',
    subtitle: 'Complete and sign the health information statement',
    required: true,
    isContract: true,
    contractId: CONTRACT_8_ID,
    contractSections: CONTRACT_8_TOTAL_SECTIONS,
  },
  {
    id: 6,
    title: 'Photo Release Form',
    subtitle: 'Review and sign the photo and media release',
    required: true,
    isContract: true,
    contractId: CONTRACT_5_ID,
    contractSections: CONTRACT_5_TOTAL_SECTIONS,
  },
  {
    id: 13,
    title: 'Risky Play Acknowledgment',
    subtitle: 'Review and sign the risky play form',
    required: true,
    isContract: true,
    contractId: CONTRACT_12_ID,
    contractSections: CONTRACT_12_TOTAL_SECTIONS,
  },
  {
    id: 7,
    title: 'Assumption of Risk and Liability Release',
    subtitle: 'Review and sign the liability release',
    required: true,
    isContract: true,
    contractId: CONTRACT_6_ID,
    contractSections: CONTRACT_6_TOTAL_SECTIONS,
  },
  {
    id: 8,
    title: 'Additional Authorized Pickup Person',
    subtitle: 'Add authorized pickup contacts and sign',
    required: false,
    isContract: true,
    contractId: CONTRACT_7_ID,
    contractSections: CONTRACT_7_TOTAL_SECTIONS,
  },
  {
    id: 9,
    title: 'Pay Registration Fee',
    subtitle: 'Submit the registration fee to complete enrollment',
    required: true,
    isContract: false,
  },
]

/** Steps that must be done before this child is enrolled. */
export function requiredItemsFor(signatureMap: SignatureMap): EnrollmentChecklistItemMeta[] {
  return ENROLLMENT_CHECKLIST_ITEMS.filter((i) => isStepRequired(i, signatureMap))
}

export const ENROLLMENT_ITEM_TITLES: Record<number, string> = Object.fromEntries(
  ENROLLMENT_CHECKLIST_ITEMS.map((item) => [item.id, item.title])
)

export function isChecklistItemComplete(
  item: EnrollmentChecklistItemMeta,
  signatureMap: SignatureMap,
  immunizationFileCount: number,
  registrationFeePaid: boolean
): boolean {
  if (item.id === 5) return immunizationFileCount > 0
  if (item.id === 9) return registrationFeePaid
  if (item.contractId && item.contractSections) {
    const version = contractVersionFor(signatureMap, item.contractId, item.contractSections)
    return isContractComplete(signatureMap, version.contractId, version.totalSections)
  }
  return false
}

export function computeIsEnrollmentComplete(
  signatureMap: SignatureMap,
  immunizationFileCount: number,
  registrationFeePaid: boolean
): boolean {
  return requiredItemsFor(signatureMap).every((item) =>
    isChecklistItemComplete(item, signatureMap, immunizationFileCount, registrationFeePaid)
  )
}

export function getChecklistCompletionStatus(
  signatureMap: SignatureMap,
  immunizationFileCount: number,
  registrationFeePaid: boolean
) {
  const items = ENROLLMENT_CHECKLIST_ITEMS.map((item) => ({
    ...item,
    required: isStepRequired(item, signatureMap),
    /** Policies an existing family may sign are listed, but don't count toward the total. */
    counted: !isOptionalNewPolicy(item.contractId, signatureMap),
    complete: isChecklistItemComplete(
      item,
      signatureMap,
      immunizationFileCount,
      registrationFeePaid
    ),
  }))
  const counted = items.filter((i) => i.counted)
  const completedCount = counted.filter((i) => i.complete).length
  return {
    items,
    completedCount,
    totalCount: counted.length,
    isEnrollmentComplete: computeIsEnrollmentComplete(
      signatureMap,
      immunizationFileCount,
      registrationFeePaid
    ),
  }
}
