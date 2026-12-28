'use client'

import AdminSheet from '../_garden/AdminSheet'
import { SendButton, SheetField, SheetFileList, SheetSection } from '../_garden/sheetParts'
import { useNotify } from '../_garden/feedback'
import { TagChip, TINT_PILL, tagTint } from '../_garden/status'
import { PillTabs } from '@/app/parent/_garden/tabs'
import { Skeleton } from '@/app/parent/_garden/states'
import { CheckIcon, Spinner, btnCoralSm, btnGhostSm, btnSageSm } from '@/app/parent/_garden/ui'
import { inputCls } from '@/app/parent/_garden/fields'
import { useToast } from '@/app/_garden/toast'
import { approveApplication } from '../../actions/approveApplication'
import { denyApplication } from '../../actions/denyApplication'
import { deactivateApplication } from '../../actions/deactivateApplication'
import { getApplicationNotes } from '../../actions/getApplicationNotes'
import { addApplicationNote } from '../../actions/addApplicationNote'
import { useState, useEffect } from 'react'
import type { FileObject } from '@supabase/storage-js'
import { listHealthInfoForms } from '../../actions/listHealthInfoForms'
import { uploadHealthInfoForm } from '../../actions/uploadHealthInfoForm'
import { deleteHealthInfoForm } from '../../actions/deleteHealthInfoForm'
import { getHealthInfoFormUrl } from '../../actions/getHealthInfoFormUrl'
import { createBrowserClient } from '@supabase/ssr'
import { getAdminEnrollmentData, type AdminEnrollmentData } from '../../actions/getAdminEnrollmentData'
import { EnrollmentProgressCard, type ApprovedApplication } from './EnrollmentProgressCard'
import { EmailThread } from './EmailThread'
import { sendEnrollmentReminderEmail } from '../../actions/sendEnrollmentReminderEmail'
import { sendEnrollmentReminder2Email } from '../../actions/sendEnrollmentReminder2Email'
import { sendEnrollmentReminder3Email } from '../../actions/sendEnrollmentReminder3Email'
import { sendEnrollmentChecklistDeadlineReminderEmail } from '../../actions/sendEnrollmentChecklistDeadlineReminderEmail'
import { sendEnrollmentConfirmationEmail } from '../../actions/sendEnrollmentConfirmationEmail'
import { sendInfoSessionInviteEmail } from '../../actions/sendInfoSessionInviteEmail'
import { sendOpenHouseEnrollmentEmail } from '../../actions/sendOpenHouseEnrollmentEmail'
import { sendPaySummerTuitionEmail } from '../../actions/sendPaySummerTuitionEmail'
import { sendPaySummerTuitionEmail2 } from '../../actions/sendPaySummerTuitionEmail2'
import { sendSummerWelcomeEmail } from '../../actions/sendSummerWelcomeEmail'
import { sendSummerTuitionDueDateReminderEmail } from '../../actions/sendSummerTuitionDueDateReminderEmail'
import { sendSummerTuitionDueDateTodayReminderEmail } from '../../actions/sendSummerTuitionDueDateTodayReminderEmail'
import { sendRegistrationFeeConfirmationEmail } from '../../actions/sendRegistrationFeeConfirmationEmail'
import { sendHomeschoolDropInConfirmationEmail } from '../../actions/sendHomeschoolDropInConfirmationEmail'
import { sendSummerStartingEmail } from '../../actions/sendSummerStartingEmail'
import { sendSummerFirstDayEmail } from '../../actions/sendSummerFirstDayEmail'
import { sendSummerWeekOneNewsletterEmail } from '../../actions/sendSummerWeekOneNewsletterEmail'
import { sendSummerWeekTwoNewsletterEmail } from '../../actions/sendSummerWeekTwoNewsletterEmail'
import { sendSummerWeekThreeNewsletterEmail } from '../../actions/sendSummerWeekThreeNewsletterEmail'
import { sendSummerWeekFourNewsletterEmail } from '../../actions/sendSummerWeekFourNewsletterEmail'
import { sendSummerWeekFiveNewsletterEmail } from '../../actions/sendSummerWeekFiveNewsletterEmail'
import { sendSummerWeekSixNewsletterEmail } from '../../actions/sendSummerWeekSixNewsletterEmail'
import { sendSummerWeekSevenNewsletterEmail } from '../../actions/sendSummerWeekSevenNewsletterEmail'
import { sendSummerWeekEightNewsletterEmail } from '../../actions/sendSummerWeekEightNewsletterEmail'
import { sendSummerWeekElevenNewsletterEmail } from '../../actions/sendSummerWeekElevenNewsletterEmail'
import { sendSummerWeekTwelveNewsletterEmail } from '../../actions/sendSummerWeekTwelveNewsletterEmail'
import { sendSchoolYearWeekOneNewsletterEmail } from '../../actions/sendSchoolYearWeekOneNewsletterEmail'
import { sendSchoolYearWeekTwoNewsletterEmail } from '../../actions/sendSchoolYearWeekTwoNewsletterEmail'
import { sendSchoolYearWeekThreeNewsletterEmail } from '../../actions/sendSchoolYearWeekThreeNewsletterEmail'
import { sendSchoolYearWeekFourNewsletterEmail } from '../../actions/sendSchoolYearWeekFourNewsletterEmail'
import { sendSchoolYearWeekFiveNewsletterEmail } from '../../actions/sendSchoolYearWeekFiveNewsletterEmail'
import { sendSchoolYearWeekSixNewsletterEmail } from '../../actions/sendSchoolYearWeekSixNewsletterEmail'
import { sendSchoolYearWeekSevenNewsletterEmail } from '../../actions/sendSchoolYearWeekSevenNewsletterEmail'
import { sendSchoolYearWeekEightNewsletterEmail } from '../../actions/sendSchoolYearWeekEightNewsletterEmail'
import { sendSchoolYearWeekNineNewsletterEmail } from '../../actions/sendSchoolYearWeekNineNewsletterEmail'
import { sendSchoolYearWeekTenNewsletterEmail } from '../../actions/sendSchoolYearWeekTenNewsletterEmail'
import { sendSchoolYearWeekElevenNewsletterEmail } from '../../actions/sendSchoolYearWeekElevenNewsletterEmail'
import { sendSchoolYearWeekTwelveNewsletterEmail } from '../../actions/sendSchoolYearWeekTwelveNewsletterEmail'
import { sendSchoolYearWeekThirteenNewsletterEmail } from '../../actions/sendSchoolYearWeekThirteenNewsletterEmail'
import { sendSchoolYearWeekFifteenNewsletterEmail } from '../../actions/sendSchoolYearWeekFifteenNewsletterEmail'
import { sendSchoolYearWeekSixteenNewsletterEmail } from '../../actions/sendSchoolYearWeekSixteenNewsletterEmail'
import { sendSchoolYearCommitmentEmail } from '../../actions/sendSchoolYearCommitmentEmail'
import { sendFreeFridayAnnouncementEmail } from '../../actions/sendFreeFridayAnnouncementEmail'
import { sendGoogleReviewIncentiveEmail } from '../../actions/sendGoogleReviewIncentiveEmail'
import { sendMeetTheTeacherJoyEmail } from '../../actions/sendMeetTheTeacherJoyEmail'
import { sendMeetTheTeacherJoyReminderEmail } from '../../actions/sendMeetTheTeacherJoyReminderEmail'
import { sendCommunityGardenDayInviteEmail } from '../../actions/sendCommunityGardenDayInviteEmail'
import { sendFunFridayConfirmationEmail } from '../../actions/sendFunFridayConfirmationEmail'
import { sendSummerTuitionConfirmationEmail } from '../../actions/sendSummerTuitionConfirmationEmail'
import { sendSchoolYearTuitionInfoEmail } from '../../actions/sendSchoolYearTuitionInfoEmail'
import { sendSchoolYearTuitionClarificationEmail } from '../../actions/sendSchoolYearTuitionClarificationEmail'
import { sendSchoolYearTuitionReminderEmail } from '../../actions/sendSchoolYearTuitionReminderEmail'
import { sendSchoolYearSeptemberTuitionReminderEmail } from '../../actions/sendSchoolYearSeptemberTuitionReminderEmail'
import { sendSchoolYearSeptemberDropInTuitionReminderEmail } from '../../actions/sendSchoolYearSeptemberDropInTuitionReminderEmail'
import { sendSchoolYearOctoberTuitionReminderEmail } from '../../actions/sendSchoolYearOctoberTuitionReminderEmail'
import { sendSchoolYearOctoberDropInTuitionReminderEmail } from '../../actions/sendSchoolYearOctoberDropInTuitionReminderEmail'
import { sendSchoolYearOctoberTuitionReminderGeneralEmail } from '../../actions/sendSchoolYearOctoberTuitionReminderGeneralEmail'
import { sendSchoolYearOctoberDueSoonTuitionReminderEmail } from '../../actions/sendSchoolYearOctoberDueSoonTuitionReminderEmail'
import { sendSchoolYearOctoberDueSoonDropInTuitionReminderEmail } from '../../actions/sendSchoolYearOctoberDueSoonDropInTuitionReminderEmail'
import { sendSchoolYearOctoberDueSoonTuitionReminderGeneralEmail } from '../../actions/sendSchoolYearOctoberDueSoonTuitionReminderGeneralEmail'
import { sendSchoolYearOctoberDueTomorrowTuitionReminderGeneralEmail } from '../../actions/sendSchoolYearOctoberDueTomorrowTuitionReminderGeneralEmail'
import { sendSchoolYearNovemberTuitionReminderGeneralEmail } from '../../actions/sendSchoolYearNovemberTuitionReminderGeneralEmail'
import { sendSchoolYearNovemberDueTonightTuitionReminderGeneralEmail } from '../../actions/sendSchoolYearNovemberDueTonightTuitionReminderGeneralEmail'
import { sendSchoolYearDecemberTuitionReminderGeneralEmail } from '../../actions/sendSchoolYearDecemberTuitionReminderGeneralEmail'
import { sendSchoolYearDecemberDueIn2DaysTuitionReminderGeneralEmail } from '../../actions/sendSchoolYearDecemberDueIn2DaysTuitionReminderGeneralEmail'
import { sendSchoolYearDecemberDueTomorrowTuitionReminderGeneralEmail } from '../../actions/sendSchoolYearDecemberDueTomorrowTuitionReminderGeneralEmail'
import { sendSchoolYearDecemberDueTonightTuitionReminderGeneralEmail } from '../../actions/sendSchoolYearDecemberDueTonightTuitionReminderGeneralEmail'
import { sendSchoolYearDecemberOverdueTuitionReminderGeneralEmail } from '../../actions/sendSchoolYearDecemberOverdueTuitionReminderGeneralEmail'
import { sendSchoolYearTuitionDueDateTodayReminderEmail } from '../../actions/sendSchoolYearTuitionDueDateTodayReminderEmail'
import { sendHomeschoolDropInTuitionReminderEmail } from '../../actions/sendHomeschoolDropInTuitionReminderEmail'
import { sendHomeschoolDropInClarificationEmail } from '../../actions/sendHomeschoolDropInClarificationEmail'
import { sendLaborDayReminderEmail } from '../../actions/sendLaborDayReminderEmail'
import { sendAftercareTodayReminderEmail } from '../../actions/sendAftercareTodayReminderEmail'
import { sendAftercareDecember17ReminderEmail } from '../../actions/sendAftercareDecember17ReminderEmail'
import { sendActivityPreferenceReminderPreview } from '../../actions/sendActivityPreferenceReminderEmail'
import { sendParentTeacherConferenceRescheduleEmail } from '../../actions/sendParentTeacherConferenceRescheduleEmail'
import { enrollApplication } from '../../actions/enrollApplication'
import { PaymentHistory } from './PaymentHistory'
import { updateApplicationProgram } from '../../actions/updateApplicationProgram'
import { updateApplicationTags } from '../../actions/updateApplicationTags'
import { updateApplicationDropInProgram } from '../../actions/updateApplicationDropInProgram'
import { updateApplicationHomeschoolPricing } from '../../actions/updateApplicationHomeschoolPricing'
import { updateApplicationTuitionPricing } from '../../actions/updateApplicationTuitionPricing'
import { schoolYearTuitionCents } from '@/shared/billing/school-year'
import { PRESET_TAGS } from '../constants/applicationTags'
import {
  PROGRAM_LABELS,
  PROGRAM_OPTIONS,
  DROP_IN_PROGRAM_OPTIONS,
  getRegistrationFeeCents,
  withCurrentOption,
  type ProgramValue,
  type DropInProgramValue,
} from '../../lib/application-programs'

export type CachedEnrollmentData = AdminEnrollmentData & {
  registrationFeePaidByStudent: Record<string, boolean>
  siblingApps: ApprovedApplication[]
}
const enrollmentCache = new Map<string, CachedEnrollmentData>()

const PROGRAM_FEES: Record<string, string> = Object.fromEntries(
  Object.keys(PROGRAM_LABELS).map((value) => [
    value,
    value === 'homeschool_drop_in' ? 'varies' : `$${getRegistrationFeeCents(value) / 100}`,
  ]),
)

function formatProgram(value: string | null): string {
  if (!value) return '—'
  return PROGRAM_LABELS[value] ?? value
}

type Application = {
  id: string
  user_id: string
  child_legal_name: string | null
  preferred_name: string | null
  dob_month: string | null
  dob_day: string | null
  dob_year: string | null
  child_age: number | null
  child_grade: string | null
  program: string | null
  drop_in_program: string | null
  registration_fee_paid?: boolean | null
  address_street: string | null
  address_city: string | null
  address_state: string | null
  address_zip: string | null
  is_homeschooled: string | null
  homeschool_explanation: string | null
  previous_schools: string | null
  previous_schools_list: string | null
  special_interests: string | null
  has_allergies: boolean | null
  allergies_description: string | null
  has_medical_conditions: boolean | null
  medical_conditions_description: string | null
  has_emergency_medications: boolean | null
  emergency_medications_description: string | null
  activities_to_avoid: string | null
  dysregulation_response: string | null
  regulation_strategies: string | null
  needs_aide: boolean | null
  needs_aide_description: string | null
  history_flags: string | null
  history_explanation: string | null
  has_custody_orders: boolean | null
  custody_orders_description: string | null
  learning_style: string | null
  strengths_interests: string | null
  current_challenges: string | null
  g1_full_name: string | null
  g1_relationship: string | null
  g1_cell_phone: string | null
  g1_work_phone: string | null
  g1_email: string | null
  g1_has_custody: boolean | null
  g1_lives_with_child: boolean | null
  g1_preferred_contact: boolean | null
  g2_full_name: string | null
  g2_relationship: string | null
  g2_cell_phone: string | null
  g2_work_phone: string | null
  g2_email: string | null
  g2_has_custody: boolean | null
  g2_lives_with_child: boolean | null
  g2_preferred_contact: boolean | null
  student_id: string | null
  admin_notes: string | null
  admin_tags: string[] | null
  use_updated_homeschool_pricing?: boolean | null
  use_updated_tuition_pricing?: boolean | null
  status: string
  approved: boolean
  approved_at: string | null
  denied: boolean
  denied_at: string | null
  denied_reason: string | null
  created_at: string | null
  is_active: boolean | null
  [key: string]: unknown
}

interface ApplicationDetailSidebarProps {
  application: Application | null
  onClose: () => void
  onApproved: (id: string) => void
  onDenied: (id: string, reason: string) => void
  onDeactivated: (id: string) => void
  onItemClick: (itemId: number, studentId: string, data: CachedEnrollmentData | null) => void
  onEnrolled: (id: string) => void
  onProgramChanged?: (id: string, program: string) => void
  onDropInChanged?: (id: string, dropInProgram: string) => void
  onHomeschoolPricingChanged?: (id: string, useUpdated: boolean) => void
  onTuitionPricingChanged?: (id: string, useUpdated: boolean) => void
  onTagsChanged?: (id: string, tags: string[]) => void
}



export function ApplicationDetailSidebar({
  application,
  onClose,
  onApproved,
  onDenied,
  onDeactivated,
  onItemClick,
  onEnrolled,
  onProgramChanged,
  onDropInChanged,
  onHomeschoolPricingChanged,
  onTuitionPricingChanged,
  onTagsChanged,
}: ApplicationDetailSidebarProps) {
  const toast = useToast()
  const notify = useNotify()
  const [notes, setNotes] = useState<{ id: string; content: string; created_at: string }[]>([])
  const [newNote, setNewNote] = useState('')
  const [isAddingNote, setIsAddingNote] = useState(false)
  const [addNoteError, setAddNoteError] = useState<string | null>(null)
  const [isApproving, setIsApproving] = useState(false)
  const [approveError, setApproveError] = useState<string | null>(null)
  const [isDenyingMode, setIsDenyingMode] = useState(false)
  const [denyReason, setDenyReason] = useState('')
  const [isDenying, setIsDenying] = useState(false)
  const [denyError, setDenyError] = useState<string | null>(null)
  const [isDeactivating, setIsDeactivating] = useState(false)
  const [reminderSending, setReminderSending] = useState(false)
  const [reminderSent, setReminderSent] = useState(false)
  const [reminderError, setReminderError] = useState<string | null>(null)
  const [reminder2Sending, setReminder2Sending] = useState(false)
  const [reminder2Sent, setReminder2Sent] = useState(false)
  const [reminder2Error, setReminder2Error] = useState<string | null>(null)
  const [reminder3Sending, setReminder3Sending] = useState(false)
  const [reminder3Sent, setReminder3Sent] = useState(false)
  const [reminder3Error, setReminder3Error] = useState<string | null>(null)
  const [checklistDeadlineReminderSending, setChecklistDeadlineReminderSending] = useState(false)
  const [checklistDeadlineReminderSent, setChecklistDeadlineReminderSent] = useState(false)
  const [checklistDeadlineReminderError, setChecklistDeadlineReminderError] = useState<string | null>(null)
  const [confirmationSending, setConfirmationSending] = useState(false)
  const [confirmationSent, setConfirmationSent] = useState(false)
  const [confirmationError, setConfirmationError] = useState<string | null>(null)
  const [infoSessionSending, setInfoSessionSending] = useState(false)
  const [infoSessionSent, setInfoSessionSent] = useState(false)
  const [infoSessionError, setInfoSessionError] = useState<string | null>(null)
  const [openHouseSending, setOpenHouseSending] = useState(false)
  const [openHouseSent, setOpenHouseSent] = useState(false)
  const [openHouseError, setOpenHouseError] = useState<string | null>(null)
  const [summerTuitionSending, setSummerTuitionSending] = useState(false)
  const [summerTuitionSent, setSummerTuitionSent] = useState(false)
  const [summerTuitionError, setSummerTuitionError] = useState<string | null>(null)
  const [summerTuition2Sending, setSummerTuition2Sending] = useState(false)
  const [summerTuition2Sent, setSummerTuition2Sent] = useState(false)
  const [summerTuition2Error, setSummerTuition2Error] = useState<string | null>(null)
  const [summerWelcomeSending, setSummerWelcomeSending] = useState(false)
  const [summerWelcomeSent, setSummerWelcomeSent] = useState(false)
  const [summerWelcomeError, setSummerWelcomeError] = useState<string | null>(null)
  const [tuitionDueSending, setTuitionDueSending] = useState(false)
  const [tuitionDueSent, setTuitionDueSent] = useState(false)
  const [tuitionDueError, setTuitionDueError] = useState<string | null>(null)
  const [tuitionDueTodaySending, setTuitionDueTodaySending] = useState(false)
  const [tuitionDueTodaySent, setTuitionDueTodaySent] = useState(false)
  const [tuitionDueTodayError, setTuitionDueTodayError] = useState<string | null>(null)
  const [regFeeSending, setRegFeeSending] = useState(false)
  const [regFeeSent, setRegFeeSent] = useState(false)
  const [regFeeError, setRegFeeError] = useState<string | null>(null)
  const [dropInConfirmSending, setDropInConfirmSending] = useState(false)
  const [dropInConfirmSent, setDropInConfirmSent] = useState(false)
  const [dropInConfirmError, setDropInConfirmError] = useState<string | null>(null)
  const [summerStartingSending, setSummerStartingSending] = useState(false)
  const [summerStartingSent, setSummerStartingSent] = useState(false)
  const [summerStartingError, setSummerStartingError] = useState<string | null>(null)
  const [summerFirstDaySending, setSummerFirstDaySending] = useState(false)
  const [summerFirstDaySent, setSummerFirstDaySent] = useState(false)
  const [summerFirstDayError, setSummerFirstDayError] = useState<string | null>(null)
  const [weekOneNewsletterSending, setWeekOneNewsletterSending] = useState(false)
  const [weekOneNewsletterSent, setWeekOneNewsletterSent] = useState(false)
  const [weekOneNewsletterError, setWeekOneNewsletterError] = useState<string | null>(null)
  const [weekTwoNewsletterSending, setWeekTwoNewsletterSending] = useState(false)
  const [weekTwoNewsletterSent, setWeekTwoNewsletterSent] = useState(false)
  const [weekTwoNewsletterError, setWeekTwoNewsletterError] = useState<string | null>(null)
  const [weekThreeNewsletterSending, setWeekThreeNewsletterSending] = useState(false)
  const [weekThreeNewsletterSent, setWeekThreeNewsletterSent] = useState(false)
  const [weekThreeNewsletterError, setWeekThreeNewsletterError] = useState<string | null>(null)
  const [weekFourNewsletterSending, setWeekFourNewsletterSending] = useState(false)
  const [weekFourNewsletterSent, setWeekFourNewsletterSent] = useState(false)
  const [weekFourNewsletterError, setWeekFourNewsletterError] = useState<string | null>(null)
  const [weekFiveNewsletterSending, setWeekFiveNewsletterSending] = useState(false)
  const [weekFiveNewsletterSent, setWeekFiveNewsletterSent] = useState(false)
  const [weekFiveNewsletterError, setWeekFiveNewsletterError] = useState<string | null>(null)
  const [weekSixNewsletterSending, setWeekSixNewsletterSending] = useState(false)
  const [weekSixNewsletterSent, setWeekSixNewsletterSent] = useState(false)
  const [weekSixNewsletterError, setWeekSixNewsletterError] = useState<string | null>(null)
  const [weekSevenNewsletterSending, setWeekSevenNewsletterSending] = useState(false)
  const [weekSevenNewsletterSent, setWeekSevenNewsletterSent] = useState(false)
  const [weekSevenNewsletterError, setWeekSevenNewsletterError] = useState<string | null>(null)
  const [weekEightNewsletterSending, setWeekEightNewsletterSending] = useState(false)
  const [weekEightNewsletterSent, setWeekEightNewsletterSent] = useState(false)
  const [weekEightNewsletterError, setWeekEightNewsletterError] = useState<string | null>(null)
  const [weekElevenNewsletterSending, setWeekElevenNewsletterSending] = useState(false)
  const [weekElevenNewsletterSent, setWeekElevenNewsletterSent] = useState(false)
  const [weekElevenNewsletterError, setWeekElevenNewsletterError] = useState<string | null>(null)
  const [weekTwelveNewsletterSending, setWeekTwelveNewsletterSending] = useState(false)
  const [weekTwelveNewsletterSent, setWeekTwelveNewsletterSent] = useState(false)
  const [weekTwelveNewsletterError, setWeekTwelveNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekOneNewsletterSending, setSchoolYearWeekOneNewsletterSending] = useState(false)
  const [schoolYearWeekOneNewsletterSent, setSchoolYearWeekOneNewsletterSent] = useState(false)
  const [schoolYearWeekOneNewsletterError, setSchoolYearWeekOneNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekTwoNewsletterSending, setSchoolYearWeekTwoNewsletterSending] = useState(false)
  const [schoolYearWeekTwoNewsletterSent, setSchoolYearWeekTwoNewsletterSent] = useState(false)
  const [schoolYearWeekTwoNewsletterError, setSchoolYearWeekTwoNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekThreeNewsletterSending, setSchoolYearWeekThreeNewsletterSending] = useState(false)
  const [schoolYearWeekThreeNewsletterSent, setSchoolYearWeekThreeNewsletterSent] = useState(false)
  const [schoolYearWeekThreeNewsletterError, setSchoolYearWeekThreeNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekFourNewsletterSending, setSchoolYearWeekFourNewsletterSending] = useState(false)
  const [schoolYearWeekFourNewsletterSent, setSchoolYearWeekFourNewsletterSent] = useState(false)
  const [schoolYearWeekFourNewsletterError, setSchoolYearWeekFourNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekFiveNewsletterSending, setSchoolYearWeekFiveNewsletterSending] = useState(false)
  const [schoolYearWeekFiveNewsletterSent, setSchoolYearWeekFiveNewsletterSent] = useState(false)
  const [schoolYearWeekFiveNewsletterError, setSchoolYearWeekFiveNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekSixNewsletterSending, setSchoolYearWeekSixNewsletterSending] = useState(false)
  const [schoolYearWeekSixNewsletterSent, setSchoolYearWeekSixNewsletterSent] = useState(false)
  const [schoolYearWeekSixNewsletterError, setSchoolYearWeekSixNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekSevenNewsletterSending, setSchoolYearWeekSevenNewsletterSending] = useState(false)
  const [schoolYearWeekSevenNewsletterSent, setSchoolYearWeekSevenNewsletterSent] = useState(false)
  const [schoolYearWeekSevenNewsletterError, setSchoolYearWeekSevenNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekEightNewsletterSending, setSchoolYearWeekEightNewsletterSending] = useState(false)
  const [schoolYearWeekEightNewsletterSent, setSchoolYearWeekEightNewsletterSent] = useState(false)
  const [schoolYearWeekEightNewsletterError, setSchoolYearWeekEightNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekNineNewsletterSending, setSchoolYearWeekNineNewsletterSending] = useState(false)
  const [schoolYearWeekNineNewsletterSent, setSchoolYearWeekNineNewsletterSent] = useState(false)
  const [schoolYearWeekNineNewsletterError, setSchoolYearWeekNineNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekTenNewsletterSending, setSchoolYearWeekTenNewsletterSending] = useState(false)
  const [schoolYearWeekTenNewsletterSent, setSchoolYearWeekTenNewsletterSent] = useState(false)
  const [schoolYearWeekTenNewsletterError, setSchoolYearWeekTenNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekElevenNewsletterSending, setSchoolYearWeekElevenNewsletterSending] = useState(false)
  const [schoolYearWeekElevenNewsletterSent, setSchoolYearWeekElevenNewsletterSent] = useState(false)
  const [schoolYearWeekElevenNewsletterError, setSchoolYearWeekElevenNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekTwelveNewsletterSending, setSchoolYearWeekTwelveNewsletterSending] = useState(false)
  const [schoolYearWeekTwelveNewsletterSent, setSchoolYearWeekTwelveNewsletterSent] = useState(false)
  const [schoolYearWeekTwelveNewsletterError, setSchoolYearWeekTwelveNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekThirteenNewsletterSending, setSchoolYearWeekThirteenNewsletterSending] = useState(false)
  const [schoolYearWeekThirteenNewsletterSent, setSchoolYearWeekThirteenNewsletterSent] = useState(false)
  const [schoolYearWeekThirteenNewsletterError, setSchoolYearWeekThirteenNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekFifteenNewsletterSending, setSchoolYearWeekFifteenNewsletterSending] = useState(false)
  const [schoolYearWeekFifteenNewsletterSent, setSchoolYearWeekFifteenNewsletterSent] = useState(false)
  const [schoolYearWeekFifteenNewsletterError, setSchoolYearWeekFifteenNewsletterError] = useState<string | null>(null)
  const [schoolYearWeekSixteenNewsletterSending, setSchoolYearWeekSixteenNewsletterSending] = useState(false)
  const [schoolYearWeekSixteenNewsletterSent, setSchoolYearWeekSixteenNewsletterSent] = useState(false)
  const [schoolYearWeekSixteenNewsletterError, setSchoolYearWeekSixteenNewsletterError] = useState<string | null>(null)
  const [freeFridaySending, setFreeFridaySending] = useState(false)
  const [freeFridaySent, setFreeFridaySent] = useState(false)
  const [freeFridayError, setFreeFridayError] = useState<string | null>(null)
  const [googleReviewSending, setGoogleReviewSending] = useState(false)
  const [googleReviewSent, setGoogleReviewSent] = useState(false)
  const [googleReviewError, setGoogleReviewError] = useState<string | null>(null)
  const [meetJoySending, setMeetJoySending] = useState(false)
  const [meetJoySent, setMeetJoySent] = useState(false)
  const [meetJoyError, setMeetJoyError] = useState<string | null>(null)
  const [meetJoyReminderSending, setMeetJoyReminderSending] = useState(false)
  const [meetJoyReminderSent, setMeetJoyReminderSent] = useState(false)
  const [meetJoyReminderError, setMeetJoyReminderError] = useState<string | null>(null)
  const [gardenDayInviteSending, setGardenDayInviteSending] = useState(false)
  const [gardenDayInviteSent, setGardenDayInviteSent] = useState(false)
  const [gardenDayInviteError, setGardenDayInviteError] = useState<string | null>(null)
  const [summerTuitionConfirmSending, setSummerTuitionConfirmSending] = useState(false)
  const [summerTuitionConfirmSent, setSummerTuitionConfirmSent] = useState(false)
  const [summerTuitionConfirmError, setSummerTuitionConfirmError] = useState<string | null>(null)
  const [funFridayConfirmSending, setFunFridayConfirmSending] = useState(false)
  const [funFridayConfirmSent, setFunFridayConfirmSent] = useState(false)
  const [funFridayConfirmError, setFunFridayConfirmError] = useState<string | null>(null)
  const [schoolYearCommitmentSending, setSchoolYearCommitmentSending] = useState(false)
  const [schoolYearCommitmentSent, setSchoolYearCommitmentSent] = useState(false)
  const [schoolYearCommitmentError, setSchoolYearCommitmentError] = useState<string | null>(null)
  const [schoolYearTuitionInfoSending, setSchoolYearTuitionInfoSending] = useState(false)
  const [schoolYearTuitionInfoSent, setSchoolYearTuitionInfoSent] = useState(false)
  const [schoolYearTuitionInfoError, setSchoolYearTuitionInfoError] = useState<string | null>(null)
  const [schoolYearTuitionClarificationSending, setSchoolYearTuitionClarificationSending] = useState(false)
  const [schoolYearTuitionClarificationSent, setSchoolYearTuitionClarificationSent] = useState(false)
  const [schoolYearTuitionClarificationError, setSchoolYearTuitionClarificationError] = useState<string | null>(null)
  const [schoolYearTuitionReminderSending, setSchoolYearTuitionReminderSending] = useState(false)
  const [schoolYearTuitionReminderSent, setSchoolYearTuitionReminderSent] = useState(false)
  const [schoolYearTuitionReminderError, setSchoolYearTuitionReminderError] = useState<string | null>(null)
  const [schoolYearSeptemberTuitionReminderSending, setSchoolYearSeptemberTuitionReminderSending] = useState(false)
  const [schoolYearSeptemberTuitionReminderSent, setSchoolYearSeptemberTuitionReminderSent] = useState(false)
  const [schoolYearSeptemberTuitionReminderError, setSchoolYearSeptemberTuitionReminderError] = useState<string | null>(null)
  const [schoolYearSeptemberDropInTuitionReminderSending, setSchoolYearSeptemberDropInTuitionReminderSending] = useState(false)
  const [schoolYearSeptemberDropInTuitionReminderSent, setSchoolYearSeptemberDropInTuitionReminderSent] = useState(false)
  const [schoolYearSeptemberDropInTuitionReminderError, setSchoolYearSeptemberDropInTuitionReminderError] = useState<string | null>(null)
  const [aftercareTodaySending, setAftercareTodaySending] = useState(false)
  const [aftercareTodaySent, setAftercareTodaySent] = useState(false)
  const [aftercareTodayError, setAftercareTodayError] = useState<string | null>(null)
  const [aftercareDecember17Sending, setAftercareDecember17Sending] = useState(false)
  const [aftercareDecember17Sent, setAftercareDecember17Sent] = useState(false)
  const [aftercareDecember17Error, setAftercareDecember17Error] = useState<string | null>(null)
  const [laborDayReminderSending, setLaborDayReminderSending] = useState(false)
  const [laborDayReminderSent, setLaborDayReminderSent] = useState(false)
  const [laborDayReminderError, setLaborDayReminderError] = useState<string | null>(null)
  const [schoolYearTuitionDueTodayReminderSending, setSchoolYearTuitionDueTodayReminderSending] = useState(false)
  const [schoolYearTuitionDueTodayReminderSent, setSchoolYearTuitionDueTodayReminderSent] = useState(false)
  const [schoolYearTuitionDueTodayReminderError, setSchoolYearTuitionDueTodayReminderError] = useState<string | null>(null)
  const [homeschoolDropInTuitionReminderSending, setHomeschoolDropInTuitionReminderSending] = useState(false)
  const [homeschoolDropInTuitionReminderSent, setHomeschoolDropInTuitionReminderSent] = useState(false)
  const [homeschoolDropInTuitionReminderError, setHomeschoolDropInTuitionReminderError] = useState<string | null>(null)
  const [homeschoolDropInClarificationSending, setHomeschoolDropInClarificationSending] = useState(false)
  const [homeschoolDropInClarificationSent, setHomeschoolDropInClarificationSent] = useState(false)
  const [homeschoolDropInClarificationError, setHomeschoolDropInClarificationError] = useState<string | null>(null)
  const [homeschoolDropInClarificationUpdatedSending, setHomeschoolDropInClarificationUpdatedSending] = useState(false)
  const [homeschoolDropInClarificationUpdatedSent, setHomeschoolDropInClarificationUpdatedSent] = useState(false)
  const [homeschoolDropInClarificationUpdatedError, setHomeschoolDropInClarificationUpdatedError] = useState<string | null>(null)
  const [schoolYearTuitionInfoUpdatedSending, setSchoolYearTuitionInfoUpdatedSending] = useState(false)
  const [schoolYearTuitionInfoUpdatedSent, setSchoolYearTuitionInfoUpdatedSent] = useState(false)
  const [schoolYearTuitionInfoUpdatedError, setSchoolYearTuitionInfoUpdatedError] = useState<string | null>(null)
  const [schoolYearTuitionClarificationUpdatedSending, setSchoolYearTuitionClarificationUpdatedSending] = useState(false)
  const [schoolYearTuitionClarificationUpdatedSent, setSchoolYearTuitionClarificationUpdatedSent] = useState(false)
  const [schoolYearTuitionClarificationUpdatedError, setSchoolYearTuitionClarificationUpdatedError] = useState<string | null>(null)
  const [homeschoolDropInTuitionReminderUpdatedSending, setHomeschoolDropInTuitionReminderUpdatedSending] = useState(false)
  const [homeschoolDropInTuitionReminderUpdatedSent, setHomeschoolDropInTuitionReminderUpdatedSent] = useState(false)
  const [homeschoolDropInTuitionReminderUpdatedError, setHomeschoolDropInTuitionReminderUpdatedError] = useState<string | null>(null)
  const [schoolYearSeptemberDropInTuitionReminderUpdatedSending, setSchoolYearSeptemberDropInTuitionReminderUpdatedSending] = useState(false)
  const [schoolYearSeptemberDropInTuitionReminderUpdatedSent, setSchoolYearSeptemberDropInTuitionReminderUpdatedSent] = useState(false)
  const [schoolYearSeptemberDropInTuitionReminderUpdatedError, setSchoolYearSeptemberDropInTuitionReminderUpdatedError] = useState<string | null>(null)
  const [schoolYearOctoberTuitionReminderSending, setSchoolYearOctoberTuitionReminderSending] = useState(false)
  const [schoolYearOctoberTuitionReminderSent, setSchoolYearOctoberTuitionReminderSent] = useState(false)
  const [schoolYearOctoberTuitionReminderError, setSchoolYearOctoberTuitionReminderError] = useState<string | null>(null)
  const [schoolYearOctoberDropInTuitionReminderSending, setSchoolYearOctoberDropInTuitionReminderSending] = useState(false)
  const [schoolYearOctoberDropInTuitionReminderSent, setSchoolYearOctoberDropInTuitionReminderSent] = useState(false)
  const [schoolYearOctoberDropInTuitionReminderError, setSchoolYearOctoberDropInTuitionReminderError] = useState<string | null>(null)
  const [schoolYearOctoberDropInTuitionReminderUpdatedSending, setSchoolYearOctoberDropInTuitionReminderUpdatedSending] = useState(false)
  const [schoolYearOctoberDropInTuitionReminderUpdatedSent, setSchoolYearOctoberDropInTuitionReminderUpdatedSent] = useState(false)
  const [schoolYearOctoberDropInTuitionReminderUpdatedError, setSchoolYearOctoberDropInTuitionReminderUpdatedError] = useState<string | null>(null)
  const [schoolYearOctoberTuitionReminderGeneralSending, setSchoolYearOctoberTuitionReminderGeneralSending] = useState(false)
  const [schoolYearOctoberTuitionReminderGeneralSent, setSchoolYearOctoberTuitionReminderGeneralSent] = useState(false)
  const [schoolYearOctoberTuitionReminderGeneralError, setSchoolYearOctoberTuitionReminderGeneralError] = useState<string | null>(null)
  const [schoolYearOctoberDueSoonTuitionReminderSending, setSchoolYearOctoberDueSoonTuitionReminderSending] = useState(false)
  const [schoolYearOctoberDueSoonTuitionReminderSent, setSchoolYearOctoberDueSoonTuitionReminderSent] = useState(false)
  const [schoolYearOctoberDueSoonTuitionReminderError, setSchoolYearOctoberDueSoonTuitionReminderError] = useState<string | null>(null)
  const [schoolYearOctoberDueSoonDropInTuitionReminderSending, setSchoolYearOctoberDueSoonDropInTuitionReminderSending] = useState(false)
  const [schoolYearOctoberDueSoonDropInTuitionReminderSent, setSchoolYearOctoberDueSoonDropInTuitionReminderSent] = useState(false)
  const [schoolYearOctoberDueSoonDropInTuitionReminderError, setSchoolYearOctoberDueSoonDropInTuitionReminderError] = useState<string | null>(null)
  const [schoolYearOctoberDueSoonDropInTuitionReminderUpdatedSending, setSchoolYearOctoberDueSoonDropInTuitionReminderUpdatedSending] = useState(false)
  const [schoolYearOctoberDueSoonDropInTuitionReminderUpdatedSent, setSchoolYearOctoberDueSoonDropInTuitionReminderUpdatedSent] = useState(false)
  const [schoolYearOctoberDueSoonDropInTuitionReminderUpdatedError, setSchoolYearOctoberDueSoonDropInTuitionReminderUpdatedError] = useState<string | null>(null)
  const [schoolYearOctoberDueSoonTuitionReminderGeneralSending, setSchoolYearOctoberDueSoonTuitionReminderGeneralSending] = useState(false)
  const [schoolYearOctoberDueSoonTuitionReminderGeneralSent, setSchoolYearOctoberDueSoonTuitionReminderGeneralSent] = useState(false)
  const [schoolYearOctoberDueSoonTuitionReminderGeneralError, setSchoolYearOctoberDueSoonTuitionReminderGeneralError] = useState<string | null>(null)
  const [schoolYearOctoberDueTomorrowTuitionReminderGeneralSending, setSchoolYearOctoberDueTomorrowTuitionReminderGeneralSending] = useState(false)
  const [schoolYearOctoberDueTomorrowTuitionReminderGeneralSent, setSchoolYearOctoberDueTomorrowTuitionReminderGeneralSent] = useState(false)
  const [schoolYearOctoberDueTomorrowTuitionReminderGeneralError, setSchoolYearOctoberDueTomorrowTuitionReminderGeneralError] = useState<string | null>(null)
  const [schoolYearNovemberTuitionReminderGeneralSending, setSchoolYearNovemberTuitionReminderGeneralSending] = useState(false)
  const [schoolYearNovemberTuitionReminderGeneralSent, setSchoolYearNovemberTuitionReminderGeneralSent] = useState(false)
  const [schoolYearNovemberTuitionReminderGeneralError, setSchoolYearNovemberTuitionReminderGeneralError] = useState<string | null>(null)
  const [schoolYearNovemberDueTonightTuitionReminderGeneralSending, setSchoolYearNovemberDueTonightTuitionReminderGeneralSending] = useState(false)
  const [schoolYearNovemberDueTonightTuitionReminderGeneralSent, setSchoolYearNovemberDueTonightTuitionReminderGeneralSent] = useState(false)
  const [schoolYearNovemberDueTonightTuitionReminderGeneralError, setSchoolYearNovemberDueTonightTuitionReminderGeneralError] = useState<string | null>(null)
  const [schoolYearDecemberTuitionReminderGeneralSending, setSchoolYearDecemberTuitionReminderGeneralSending] = useState(false)
  const [schoolYearDecemberTuitionReminderGeneralSent, setSchoolYearDecemberTuitionReminderGeneralSent] = useState(false)
  const [schoolYearDecemberTuitionReminderGeneralError, setSchoolYearDecemberTuitionReminderGeneralError] = useState<string | null>(null)
  const [schoolYearDecemberDueIn2DaysTuitionReminderGeneralSending, setSchoolYearDecemberDueIn2DaysTuitionReminderGeneralSending] = useState(false)
  const [schoolYearDecemberDueIn2DaysTuitionReminderGeneralSent, setSchoolYearDecemberDueIn2DaysTuitionReminderGeneralSent] = useState(false)
  const [schoolYearDecemberDueIn2DaysTuitionReminderGeneralError, setSchoolYearDecemberDueIn2DaysTuitionReminderGeneralError] = useState<string | null>(null)
  const [schoolYearDecemberDueTomorrowTuitionReminderGeneralSending, setSchoolYearDecemberDueTomorrowTuitionReminderGeneralSending] = useState(false)
  const [schoolYearDecemberDueTomorrowTuitionReminderGeneralSent, setSchoolYearDecemberDueTomorrowTuitionReminderGeneralSent] = useState(false)
  const [schoolYearDecemberDueTomorrowTuitionReminderGeneralError, setSchoolYearDecemberDueTomorrowTuitionReminderGeneralError] = useState<string | null>(null)
  const [schoolYearDecemberDueTonightTuitionReminderGeneralSending, setSchoolYearDecemberDueTonightTuitionReminderGeneralSending] = useState(false)
  const [schoolYearDecemberDueTonightTuitionReminderGeneralSent, setSchoolYearDecemberDueTonightTuitionReminderGeneralSent] = useState(false)
  const [schoolYearDecemberDueTonightTuitionReminderGeneralError, setSchoolYearDecemberDueTonightTuitionReminderGeneralError] = useState<string | null>(null)
  const [schoolYearDecemberOverdueTuitionReminderGeneralSending, setSchoolYearDecemberOverdueTuitionReminderGeneralSending] = useState(false)
  const [schoolYearDecemberOverdueTuitionReminderGeneralSent, setSchoolYearDecemberOverdueTuitionReminderGeneralSent] = useState(false)
  const [schoolYearDecemberOverdueTuitionReminderGeneralError, setSchoolYearDecemberOverdueTuitionReminderGeneralError] = useState<string | null>(null)
  const [activityPrefReminderSending, setActivityPrefReminderSending] = useState(false)
  const [activityPrefReminderSent, setActivityPrefReminderSent] = useState(false)
  const [activityPrefReminderError, setActivityPrefReminderError] = useState<string | null>(null)
  const [ptcRescheduleSending, setPtcRescheduleSending] = useState(false)
  const [ptcRescheduleSent, setPtcRescheduleSent] = useState(false)
  const [ptcRescheduleError, setPtcRescheduleError] = useState<string | null>(null)
  const [tagInput, setTagInput] = useState('')
  const [tagSaving, setTagSaving] = useState(false)
  const [tagError, setTagError] = useState<string | null>(null)
  const [enrollmentData, setEnrollmentData] = useState<AdminEnrollmentData & { registrationFeePaidByStudent: Record<string, boolean> } | null>(null)
  const [enrollmentLoading, setEnrollmentLoading] = useState(false)
  const [siblingApps, setSiblingApps] = useState<ApprovedApplication[]>([])
  const [isEnrolling, setIsEnrolling] = useState(false)
  const [enrollError, setEnrollError] = useState<string | null>(null)
  const [emailThreadKey, setEmailThreadKey] = useState(0)
  const [outreachTab, setOutreachTab] = useState<'enrollment' | 'summer' | 'newsletters' | 'schoolYear' | 'other'>('enrollment')
  const [isEditingProgram, setIsEditingProgram] = useState(false)
  const [selectedProgram, setSelectedProgram] = useState<string>(application?.program ?? '')
  const [isUpdatingProgram, setIsUpdatingProgram] = useState(false)
  const [programUpdateError, setProgramUpdateError] = useState<string | null>(null)
  const [isEditingDropIn, setIsEditingDropIn] = useState(false)
  const [selectedDropIn, setSelectedDropIn] = useState<string>(application?.drop_in_program ?? '')
  const [isUpdatingDropIn, setIsUpdatingDropIn] = useState(false)
  const [dropInUpdateError, setDropInUpdateError] = useState<string | null>(null)
  const [isUpdatingHomeschoolPricing, setIsUpdatingHomeschoolPricing] = useState(false)
  const [homeschoolPricingUpdateError, setHomeschoolPricingUpdateError] = useState<string | null>(null)
  const [isUpdatingTuitionPricing, setIsUpdatingTuitionPricing] = useState(false)
  const [tuitionPricingUpdateError, setTuitionPricingUpdateError] = useState<string | null>(null)

  const [healthForms, setHealthForms] = useState<FileObject[]>([])
  const [isLoadingHealthForms, setIsLoadingHealthForms] = useState(false)
  const [isUploadingHealthForm, setIsUploadingHealthForm] = useState(false)
  const [deletingHealthFormPath, setDeletingHealthFormPath] = useState<string | null>(null)
  const [healthFormError, setHealthFormError] = useState<string | null>(null)
  const [loadingHealthFormPreviewPath, setLoadingHealthFormPreviewPath] = useState<string | null>(null)
  const MAX_HEALTH_FORM_FILES = 10
  const HEALTH_FORM_MAX_FILE_SIZE = 10 * 1024 * 1024
  const HEALTH_FORM_ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']

  useEffect(() => {
    if (!application?.approved) {
      setEnrollmentData(null)
      setSiblingApps([])
      return
    }

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    const load = async () => {
      // Cache hit — use immediately, no loading state
      const cached = enrollmentCache.get(application.user_id)
      if (cached) {
        setSiblingApps(cached.siblingApps)
        setEnrollmentData(cached)
        return
      }

      setEnrollmentLoading(true)
      try {
        const { data: appRows } = await supabase
          .schema('parent_app')
          .from('applications')
          .select('id, user_id, student_id, child_legal_name, preferred_name, registration_fee_paid')
          .eq('user_id', application.user_id)
          .eq('approved', true)

        const validApps: ApprovedApplication[] = (appRows ?? []).filter(
          (a): a is ApprovedApplication => a.student_id != null
        )

        const studentIds = validApps.map((a) => a.student_id)

        if (studentIds.length === 0) {
          const result: CachedEnrollmentData = {
            signaturesByStudent: {},
            immunizationFileCountByStudent: {},
            religiousExemptionCountByStudent: {},
            healthInfoByStudent: {},
            medicationPlanByStudent: {},
            photoConsentByStudent: {},
            authorizedPickupByStudent: {},
            healthStatementByStudent: {},
            registrationFeePaidByStudent: {},
            siblingApps: validApps,
          }
          enrollmentCache.set(application.user_id, result)
          setSiblingApps(validApps)
          setEnrollmentData(result)
          setEnrollmentLoading(false)
          return
        }

        const registrationFeePaidByStudent: Record<string, boolean> = {}
        for (const a of validApps) {
          registrationFeePaidByStudent[a.student_id] = a.registration_fee_paid ?? false
        }

        const data = await getAdminEnrollmentData(application.user_id, studentIds)
        const result = { ...data, registrationFeePaidByStudent, siblingApps: validApps }
        enrollmentCache.set(application.user_id, result)
        setEnrollmentData(result)
        setSiblingApps(validApps)
      } catch (err) {
        console.error('Failed to load enrollment data', err)
        setEnrollmentData(null)
      } finally {
        setEnrollmentLoading(false)
      }
    }

    load()
  }, [application?.id, application?.approved, application?.user_id])

  useEffect(() => {
    setIsEditingProgram(false)
    setSelectedProgram(application?.program ?? '')
    setProgramUpdateError(null)
    setIsEditingDropIn(false)
    setSelectedDropIn(application?.drop_in_program ?? '')
    setDropInUpdateError(null)
  }, [application?.id])

  useEffect(() => {
    setNotes([])
    setNewNote('')
    if (application?.id) {
      getApplicationNotes(application.id).then((res) => {
        if (res.notes) setNotes(res.notes)
      })
    }
  }, [application?.id])

  useEffect(() => {
    setHealthForms([])
    setHealthFormError(null)
    if (!application?.approved || !application?.student_id) return
    const studentId = application.student_id
    setIsLoadingHealthForms(true)
    listHealthInfoForms(studentId).then((res) => {
      if (res.error) setHealthFormError(res.error)
      else setHealthForms(res.files as FileObject[])
      setIsLoadingHealthForms(false)
    })
  }, [application?.id])

  if (!application) return null

  const loadHealthForms = async () => {
    if (!application.student_id) return
    setIsLoadingHealthForms(true)
    const res = await listHealthInfoForms(application.student_id)
    if (res.error) setHealthFormError(res.error)
    else setHealthForms(res.files as FileObject[])
    setIsLoadingHealthForms(false)
  }

  const handleHealthFormUpload = async (file: File) => {
    if (!application.student_id) return
    if (!HEALTH_FORM_ACCEPTED_TYPES.includes(file.type)) {
      setHealthFormError('File type not supported. Use PDF, JPEG, PNG, WEBP, or HEIC.')
      return
    }
    if (file.size > HEALTH_FORM_MAX_FILE_SIZE) {
      setHealthFormError('File exceeds 10 MB limit.')
      return
    }
    if (healthForms.length >= MAX_HEALTH_FORM_FILES) {
      setHealthFormError(`Maximum ${MAX_HEALTH_FORM_FILES} files allowed.`)
      return
    }
    setHealthFormError(null)
    setIsUploadingHealthForm(true)
    const fd = new FormData()
    fd.append('studentId', application.student_id)
    fd.append('file', file)
    const result = await uploadHealthInfoForm(fd)
    notify(result, {
      success: `Health info form uploaded · ${application.child_legal_name ?? 'student'}`,
      successMessage: file.name,
      error: `Couldn't upload · ${file.name}`,
      retry: () => void handleHealthFormUpload(file),
    })
    if ('error' in result && result.error) setHealthFormError(result.error)
    else await loadHealthForms()
    setIsUploadingHealthForm(false)
  }

  const handleHealthFormDelete = async (path: string) => {
    setDeletingHealthFormPath(path)
    const result = await deleteHealthInfoForm(path)
    notify(result, {
      success: `Health info form deleted · ${application.child_legal_name ?? 'student'}`,
      error: "Couldn't delete the file",
      retry: () => void handleHealthFormDelete(path),
    })
    if ('error' in result && result.error) setHealthFormError(result.error)
    else await loadHealthForms()
    setDeletingHealthFormPath(null)
  }

  const handleHealthFormDownload = async (path: string) => {
    setLoadingHealthFormPreviewPath(path)
    const result = await getHealthInfoFormUrl(path)
    setLoadingHealthFormPreviewPath(null)
    if ('error' in result) {
      setHealthFormError(result.error ?? 'Unknown error')
      toast.show({
        tone: 'error',
        title: "Couldn't open the file",
        message: result.error ?? 'Unknown error',
        action: { label: 'Try again', onClick: () => void handleHealthFormDownload(path) },
      })
      return
    }
    if ('url' in result && result.url) window.open(result.url, '_blank')
  }

  const isActioned = application.approved || application.denied
  const who = application.child_legal_name || application.g1_full_name || 'this application'

  /** Toast for an outreach email: names the email and the family. */
  const emailToast = (result: { success: boolean; error?: string }, label: string, retry: () => void) => {
    const what = label.replace(/^Send /, '')
    if (result.success) {
      toast.show({ tone: 'success', title: `${what} sent · ${who}`, message: application.g1_email ?? undefined })
    } else {
      toast.show({
        tone: 'error',
        title: `Couldn't send · ${who}`,
        message: result.error ?? 'Failed to send',
        action: { label: 'Try again', onClick: () => void retry() },
      })
    }
  }

  const handleAddNote = async () => {
    if (!newNote.trim()) return
    setIsAddingNote(true)
    setAddNoteError(null)
    const result = await addApplicationNote(application.id, newNote.trim())
    setIsAddingNote(false)
    if (result.note) {
      setNotes((prev) => [result.note!, ...prev])
      setNewNote('')
      toast.show({ tone: 'success', title: `Note added · ${who}` })
    } else {
      setAddNoteError(result.error ?? 'Failed to add note')
      toast.show({
        tone: 'error',
        title: `Couldn't add the note · ${who}`,
        message: result.error ?? 'Failed to add note',
        action: { label: 'Try again', onClick: () => void handleAddNote() },
      })
    }
  }

  const handleApprove = async () => {
    if (isApproving || isActioned) return
    setIsApproving(true)
    setApproveError(null)
    const result = await approveApplication(application.id)
    setIsApproving(false)
    notify(result, { success: `Approved · ${who}`, error: `Couldn't approve · ${who}`, retry: () => void handleApprove() })
    if (result.success) {
      onApproved(application.id)
    } else {
      setApproveError(result.error ?? 'Failed to approve')
    }
  }

  const handleDeactivate = async () => {
    if (isDeactivating) return
    setIsDeactivating(true)
    const result = await deactivateApplication(application.id)
    setIsDeactivating(false)
    notify(result, { success: `Marked inactive · ${who}`, error: `Couldn't mark inactive · ${who}`, retry: () => void handleDeactivate() })
    if (result.success) {
      onDeactivated(application.id)
    }
  }

  const handleDenyConfirm = async () => {
    if (isDenying || !denyReason.trim()) return
    setIsDenying(true)
    setDenyError(null)
    const result = await denyApplication(application.id, denyReason.trim())
    setIsDenying(false)
    notify(result, { success: `Denied · ${who}`, error: `Couldn't deny · ${who}`, retry: () => void handleDenyConfirm() })
    if (result.success) {
      onDenied(application.id, denyReason.trim())
      setIsDenyingMode(false)
      setDenyReason('')
    } else {
      setDenyError(result.error ?? 'Failed to deny')
    }
  }

  const handleEnroll = async () => {
    if (isEnrolling) return
    setIsEnrolling(true)
    setEnrollError(null)
    const result = await enrollApplication(application.id)
    setIsEnrolling(false)
    notify(result, { success: `Marked as enrolled · ${who}`, error: `Couldn't enroll · ${who}`, retry: () => void handleEnroll() })
    if (result.success) {
      onEnrolled(application.id)
    } else {
      setEnrollError(result.error ?? 'Failed to enroll')
    }
  }

  const handleProgramChange = async () => {
    if (!selectedProgram || selectedProgram === application.program) {
      setIsEditingProgram(false)
      return
    }
    setIsUpdatingProgram(true)
    setProgramUpdateError(null)
    const result = await updateApplicationProgram(
      application.id,
      selectedProgram as ProgramValue
    )
    setIsUpdatingProgram(false)
    notify(result, {
      success: `Program updated · ${who}`,
      successMessage: formatProgram(selectedProgram),
      error: `Couldn't update the program · ${who}`,
      retry: () => void handleProgramChange(),
    })
    if (result.success) {
      setIsEditingProgram(false)
      onProgramChanged?.(application.id, selectedProgram)
    } else {
      setProgramUpdateError(result.error ?? 'Failed to update program')
    }
  }

  const handleDropInChange = async () => {
    if (!selectedDropIn || selectedDropIn === application.drop_in_program) {
      setIsEditingDropIn(false)
      return
    }
    setIsUpdatingDropIn(true)
    setDropInUpdateError(null)
    const result = await updateApplicationDropInProgram(
      application.id,
      selectedDropIn as DropInProgramValue
    )
    setIsUpdatingDropIn(false)
    notify(result, {
      success: `Drop-in program updated · ${who}`,
      successMessage: formatProgram(selectedDropIn),
      error: `Couldn't update the drop-in program · ${who}`,
      retry: () => void handleDropInChange(),
    })
    if (result.success) {
      setIsEditingDropIn(false)
      onDropInChanged?.(application.id, selectedDropIn)
    } else {
      setDropInUpdateError(result.error ?? 'Failed to update drop-in program')
    }
  }

  const handleHomeschoolPricingToggle = async () => {
    const nextValue = !application.use_updated_homeschool_pricing
    setIsUpdatingHomeschoolPricing(true)
    setHomeschoolPricingUpdateError(null)
    const result = await updateApplicationHomeschoolPricing(application.id, nextValue)
    setIsUpdatingHomeschoolPricing(false)
    notify(result, {
      success: `Pricing updated · ${who}`,
      successMessage: nextValue ? 'Updated (tuition page)' : 'Founding family',
      error: `Couldn't update pricing · ${who}`,
      retry: () => void handleHomeschoolPricingToggle(),
    })
    if (result.success) {
      onHomeschoolPricingChanged?.(application.id, nextValue)
    } else {
      setHomeschoolPricingUpdateError(result.error ?? 'Failed to update pricing')
    }
  }

  /** Whole-dollar monthly full-time tuition for this child at either rate, e.g. "$1,195/mo". */
  const tuitionPerMonth = (useUpdated: boolean) =>
    `$${(schoolYearTuitionCents(application.child_grade, useUpdated) / 100).toLocaleString('en-US')}/mo`

  const handleTuitionPricingToggle = async () => {
    const nextValue = !application.use_updated_tuition_pricing
    setIsUpdatingTuitionPricing(true)
    setTuitionPricingUpdateError(null)
    const result = await updateApplicationTuitionPricing(application.id, nextValue)
    setIsUpdatingTuitionPricing(false)
    notify(result, {
      success: `Tuition rate updated · ${who}`,
      successMessage: `${nextValue ? 'New rate' : 'Founding rate'} · ${tuitionPerMonth(nextValue)}`,
      error: `Couldn't update the tuition rate · ${who}`,
      retry: () => void handleTuitionPricingToggle(),
    })
    if (result.success) {
      onTuitionPricingChanged?.(application.id, nextValue)
    } else {
      setTuitionPricingUpdateError(result.error ?? 'Failed to update tuition rate')
    }
  }

  const handleSendRegFeeConfirmation = async () => {
    if (regFeeSending || !application.g1_email) return
    setRegFeeSending(true)
    setRegFeeError(null)
    const feeStr = (PROGRAM_FEES[application.program ?? ''] ?? '$0').replace('$', '')
    const result = await sendRegistrationFeeConfirmationEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      program: application.program,
      amountDollars: feeStr,
      email: application.g1_email,
    })
    setRegFeeSending(false)
    emailToast(result, 'Send Reg Fee Confirmation', handleSendRegFeeConfirmation)
    if (result.success) {
      setRegFeeSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setRegFeeSent(false), 3000)
    } else {
      setRegFeeError(result.error ?? 'Failed to send')
    }
  }

  const handleSendDropInConfirmation = async () => {
    if (dropInConfirmSending || !application.g1_email) return
    setDropInConfirmSending(true)
    setDropInConfirmError(null)
    const result = await sendHomeschoolDropInConfirmationEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      applicationId: application.id,
    })
    setDropInConfirmSending(false)
    emailToast(result, 'Send Drop-In Payment Confirmation', handleSendDropInConfirmation)
    if (result.success) {
      setDropInConfirmSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setDropInConfirmSent(false), 3000)
    } else {
      setDropInConfirmError(result.error ?? 'Failed to send')
    }
  }

  const handleSendEnrollmentConfirmation = async () => {
    if (confirmationSending || !application.g1_email) return
    setConfirmationSending(true)
    setConfirmationError(null)
    const result = await sendEnrollmentConfirmationEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      program: application.program,
      email: application.g1_email,
    })
    setConfirmationSending(false)
    emailToast(result, 'Send Enrollment Confirmation', handleSendEnrollmentConfirmation)
    if (result.success) {
      setConfirmationSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setConfirmationSent(false), 3000)
    } else {
      setConfirmationError(result.error ?? 'Failed to send')
    }
  }

  const handleSendInfoSessionInvite = async () => {
    if (infoSessionSending || !application.g1_email) return
    setInfoSessionSending(true)
    setInfoSessionError(null)
    const result = await sendInfoSessionInviteEmail({
      name: application.g1_full_name ?? '',
      email: application.g1_email,
    })
    setInfoSessionSending(false)
    emailToast(result, 'Send Info Session Invite', handleSendInfoSessionInvite)
    if (result.success) {
      setInfoSessionSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setInfoSessionSent(false), 3000)
    } else {
      setInfoSessionError(result.error ?? 'Failed to send')
    }
  }

  const handleSendEnrollmentReminder = async () => {
    if (reminderSending || !application.g1_email) return
    setReminderSending(true)
    setReminderError(null)
    const result = await sendEnrollmentReminderEmail({
      applicationId: application.id,
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      program: application.program,
      email: application.g1_email,
    })
    setReminderSending(false)
    emailToast(result, 'Send Enrollment Reminder', handleSendEnrollmentReminder)
    if (result.success) {
      setReminderSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setReminderSent(false), 3000)
    } else {
      setReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendEnrollmentReminder2 = async () => {
    if (reminder2Sending || !application.g1_email) return
    setReminder2Sending(true)
    setReminder2Error(null)
    const result = await sendEnrollmentReminder2Email({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      program: application.program,
      email: application.g1_email,
    })
    setReminder2Sending(false)
    emailToast(result, 'Send Enrollment Reminder 2', handleSendEnrollmentReminder2)
    if (result.success) {
      setReminder2Sent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setReminder2Sent(false), 3000)
    } else {
      setReminder2Error(result.error ?? 'Failed to send')
    }
  }

  const handleSendEnrollmentReminder3 = async () => {
    if (reminder3Sending || !application.g1_email) return
    setReminder3Sending(true)
    setReminder3Error(null)
    const result = await sendEnrollmentReminder3Email({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      program: application.program,
      email: application.g1_email,
    })
    setReminder3Sending(false)
    emailToast(result, 'Send Enrollment Reminder 3', handleSendEnrollmentReminder3)
    if (result.success) {
      setReminder3Sent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setReminder3Sent(false), 3000)
    } else {
      setReminder3Error(result.error ?? 'Failed to send')
    }
  }

  const handleSendEnrollmentChecklistDeadlineReminder = async () => {
    if (checklistDeadlineReminderSending || !application.g1_email) return
    setChecklistDeadlineReminderSending(true)
    setChecklistDeadlineReminderError(null)
    const result = await sendEnrollmentChecklistDeadlineReminderEmail({
      applicationId: application.id,
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setChecklistDeadlineReminderSending(false)
    emailToast(result, 'Send Enrollment Checklist Reminder (Aug 17)', handleSendEnrollmentChecklistDeadlineReminder)
    if (result.success) {
      setChecklistDeadlineReminderSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setChecklistDeadlineReminderSent(false), 3000)
    } else {
      setChecklistDeadlineReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendPaySummerTuition = async () => {
    if (summerTuitionSending || !application.g1_email) return
    setSummerTuitionSending(true)
    setSummerTuitionError(null)
    const result = await sendPaySummerTuitionEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSummerTuitionSending(false)
    emailToast(result, 'Send Summer Week Selection', handleSendPaySummerTuition)
    if (result.success) {
      setSummerTuitionSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSummerTuitionSent(false), 3000)
    } else {
      setSummerTuitionError(result.error ?? 'Failed to send')
    }
  }

  const handleSendPaySummerTuition2 = async () => {
    if (summerTuition2Sending || !application.g1_email) return
    setSummerTuition2Sending(true)
    setSummerTuition2Error(null)
    const result = await sendPaySummerTuitionEmail2({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSummerTuition2Sending(false)
    emailToast(result, 'Send Summer Week Selection 2', handleSendPaySummerTuition2)
    if (result.success) {
      setSummerTuition2Sent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSummerTuition2Sent(false), 3000)
    } else {
      setSummerTuition2Error(result.error ?? 'Failed to send')
    }
  }

  const handleSendSummerWelcome = async () => {
    if (summerWelcomeSending || !application.g1_email) return
    setSummerWelcomeSending(true)
    setSummerWelcomeError(null)
    const result = await sendSummerWelcomeEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSummerWelcomeSending(false)
    emailToast(result, 'Send Summer Welcome', handleSendSummerWelcome)
    if (result.success) {
      setSummerWelcomeSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSummerWelcomeSent(false), 3000)
    } else {
      setSummerWelcomeError(result.error ?? 'Failed to send')
    }
  }

  const handleSendTuitionDueReminder = async () => {
    if (tuitionDueSending || !application.g1_email) return
    setTuitionDueSending(true)
    setTuitionDueError(null)
    const result = await sendSummerTuitionDueDateReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setTuitionDueSending(false)
    emailToast(result, 'Send Summer Tuition Due Date Reminder', handleSendTuitionDueReminder)
    if (result.success) {
      setTuitionDueSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setTuitionDueSent(false), 3000)
    } else {
      setTuitionDueError(result.error ?? 'Failed to send')
    }
  }

  const handleSendTuitionDueTodayReminder = async () => {
    if (tuitionDueTodaySending || !application.g1_email) return
    setTuitionDueTodaySending(true)
    setTuitionDueTodayError(null)
    const result = await sendSummerTuitionDueDateTodayReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setTuitionDueTodaySending(false)
    emailToast(result, 'Send Tuition Due Today Reminder', handleSendTuitionDueTodayReminder)
    if (result.success) {
      setTuitionDueTodaySent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setTuitionDueTodaySent(false), 3000)
    } else {
      setTuitionDueTodayError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSummerStarting = async () => {
    if (summerStartingSending || !application.g1_email) return
    setSummerStartingSending(true)
    setSummerStartingError(null)
    const result = await sendSummerStartingEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      program: application.program,
    })
    setSummerStartingSending(false)
    emailToast(result, 'Send Summer Starting Soon', handleSendSummerStarting)
    if (result.success) {
      setSummerStartingSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSummerStartingSent(false), 3000)
    } else {
      setSummerStartingError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSummerFirstDay = async () => {
    if (summerFirstDaySending || !application.g1_email) return
    setSummerFirstDaySending(true)
    setSummerFirstDayError(null)
    const result = await sendSummerFirstDayEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSummerFirstDaySending(false)
    emailToast(result, 'Send Summer First Day', handleSendSummerFirstDay)
    if (result.success) {
      setSummerFirstDaySent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSummerFirstDaySent(false), 3000)
    } else {
      setSummerFirstDayError(result.error ?? 'Failed to send')
    }
  }

  const handleSendFreeFriday = async () => {
    if (freeFridaySending || !application.g1_email) return
    setFreeFridaySending(true)
    setFreeFridayError(null)
    const result = await sendFreeFridayAnnouncementEmail({
      parentName: application.g1_full_name ?? '',
      childName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setFreeFridaySending(false)
    emailToast(result, 'Send Free Friday Announcement', handleSendFreeFriday)
    if (result.success) {
      setFreeFridaySent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setFreeFridaySent(false), 3000)
    } else {
      setFreeFridayError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSummerTuitionConfirmation = async () => {
    if (summerTuitionConfirmSending || !application.g1_email) return
    setSummerTuitionConfirmSending(true)
    setSummerTuitionConfirmError(null)
    const result = await sendSummerTuitionConfirmationEmail({
      parentId: application.user_id,
      applicationId: application.id,
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSummerTuitionConfirmSending(false)
    emailToast(result, 'Send Summer Tuition Confirmation', handleSendSummerTuitionConfirmation)
    if (result.success) {
      setSummerTuitionConfirmSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSummerTuitionConfirmSent(false), 3000)
    } else {
      setSummerTuitionConfirmError(result.error ?? 'Failed to send')
    }
  }

  const handleSendFunFridayConfirmation = async () => {
    if (funFridayConfirmSending || !application.g1_email) return
    setFunFridayConfirmSending(true)
    setFunFridayConfirmError(null)
    const result = await sendFunFridayConfirmationEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      applicationId: application.id,
    })
    setFunFridayConfirmSending(false)
    emailToast(result, 'Send Fun Friday Confirmation', handleSendFunFridayConfirmation)
    if (result.success) {
      setFunFridayConfirmSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setFunFridayConfirmSent(false), 3000)
    } else {
      setFunFridayConfirmError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearCommitment = async () => {
    if (schoolYearCommitmentSending || !application.g1_email) return
    setSchoolYearCommitmentSending(true)
    setSchoolYearCommitmentError(null)
    const result = await sendSchoolYearCommitmentEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearCommitmentSending(false)
    emailToast(result, 'Send School Year Commitment Request', handleSendSchoolYearCommitment)
    if (result.success) {
      setSchoolYearCommitmentSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearCommitmentSent(false), 3000)
    } else {
      setSchoolYearCommitmentError(result.error ?? 'Failed to send')
    }
  }

  const handleSendGoogleReviewIncentive = async () => {
    if (googleReviewSending || !application.g1_email) return
    setGoogleReviewSending(true)
    setGoogleReviewError(null)
    const result = await sendGoogleReviewIncentiveEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setGoogleReviewSending(false)
    emailToast(result, 'Send Google Review Incentive', handleSendGoogleReviewIncentive)
    if (result.success) {
      setGoogleReviewSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setGoogleReviewSent(false), 3000)
    } else {
      setGoogleReviewError(result.error ?? 'Failed to send')
    }
  }

  async function handleSendMeetJoy() {
    if (!application?.g1_email) return
    setMeetJoySending(true)
    setMeetJoyError(null)
    const result = await sendMeetTheTeacherJoyEmail({
      parentName: application.g1_full_name ?? '',
      email: application.g1_email,
    })
    setMeetJoySending(false)
    emailToast(result, 'Send Meet Miss Joy Invite', handleSendMeetJoy)
    if (result.success) {
      setMeetJoySent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setMeetJoySent(false), 3000)
    } else {
      setMeetJoyError(result.error ?? 'Failed to send')
    }
  }

  async function handleSendMeetJoyReminder() {
    if (!application?.g1_email) return
    setMeetJoyReminderSending(true)
    setMeetJoyReminderError(null)
    const result = await sendMeetTheTeacherJoyReminderEmail({
      parentName: application.g1_full_name ?? '',
      email: application.g1_email,
    })
    setMeetJoyReminderSending(false)
    emailToast(result, 'Send Meet Miss Joy Reminder', handleSendMeetJoyReminder)
    if (result.success) {
      setMeetJoyReminderSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setMeetJoyReminderSent(false), 3000)
    } else {
      setMeetJoyReminderError(result.error ?? 'Failed to send')
    }
  }

  async function handleSendActivityPrefReminder() {
    if (!application?.g1_email || !application?.student_id) return
    setActivityPrefReminderSending(true)
    setActivityPrefReminderError(null)
    const result = await sendActivityPreferenceReminderPreview({
      email: application.g1_email,
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? 'your child',
    })
    setActivityPrefReminderSending(false)
    emailToast(result, 'Send Activity Preference Reminder', handleSendActivityPrefReminder)
    if (result.success) {
      setActivityPrefReminderSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setActivityPrefReminderSent(false), 3000)
    } else {
      setActivityPrefReminderError(result.error ?? 'Failed to send')
    }
  }

  async function handleSendPtcReschedule() {
    if (!application?.g1_email) return
    setPtcRescheduleSending(true)
    setPtcRescheduleError(null)
    const result = await sendParentTeacherConferenceRescheduleEmail({
      email: application.g1_email,
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? 'your child',
    })
    setPtcRescheduleSending(false)
    emailToast(result, 'Send PTC Reschedule Email', handleSendPtcReschedule)
    if (result.success) {
      setPtcRescheduleSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setPtcRescheduleSent(false), 3000)
    } else {
      setPtcRescheduleError(result.error ?? 'Failed to send')
    }
  }

  async function handleSendGardenDayInvite() {
    if (!application?.g1_email) return
    setGardenDayInviteSending(true)
    setGardenDayInviteError(null)
    const result = await sendCommunityGardenDayInviteEmail({
      g1FullName: application.g1_full_name ?? '',
      email: application.g1_email,
    })
    setGardenDayInviteSending(false)
    emailToast(result, 'Send Community Garden Day Invite', handleSendGardenDayInvite)
    if (result.success) {
      setGardenDayInviteSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setGardenDayInviteSent(false), 3000)
    } else {
      setGardenDayInviteError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearTuitionInfo = async () => {
    if (schoolYearTuitionInfoSending || !application.g1_email) return
    setSchoolYearTuitionInfoSending(true)
    setSchoolYearTuitionInfoError(null)
    const result = await sendSchoolYearTuitionInfoEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearTuitionInfoSending(false)
    emailToast(result, 'Send School Year Tuition Info (Founding Rate)', handleSendSchoolYearTuitionInfo)
    if (result.success) {
      setSchoolYearTuitionInfoSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearTuitionInfoError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearTuitionInfoUpdated = async () => {
    if (schoolYearTuitionInfoUpdatedSending || !application.g1_email) return
    setSchoolYearTuitionInfoUpdatedSending(true)
    setSchoolYearTuitionInfoUpdatedError(null)
    const result = await sendSchoolYearTuitionInfoEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedHomeschoolPricing: true,
    })
    setSchoolYearTuitionInfoUpdatedSending(false)
    emailToast(result, 'Send School Year Tuition Info (Updated Rate)', handleSendSchoolYearTuitionInfoUpdated)
    if (result.success) {
      setSchoolYearTuitionInfoUpdatedSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearTuitionInfoUpdatedError(result.error ?? 'Failed to send')
    }
  }

  const handleSendHomeschoolDropInClarification = async () => {
    if (homeschoolDropInClarificationSending || !application.g1_email) return
    setHomeschoolDropInClarificationSending(true)
    setHomeschoolDropInClarificationError(null)
    const result = await sendHomeschoolDropInClarificationEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setHomeschoolDropInClarificationSending(false)
    emailToast(result, 'Send Drop-In Clarification (Founding Rate)', handleSendHomeschoolDropInClarification)
    if (result.success) {
      setHomeschoolDropInClarificationSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setHomeschoolDropInClarificationError(result.error ?? 'Failed to send')
    }
  }

  const handleSendHomeschoolDropInClarificationUpdated = async () => {
    if (homeschoolDropInClarificationUpdatedSending || !application.g1_email) return
    setHomeschoolDropInClarificationUpdatedSending(true)
    setHomeschoolDropInClarificationUpdatedError(null)
    const result = await sendHomeschoolDropInClarificationEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedHomeschoolPricing: true,
    })
    setHomeschoolDropInClarificationUpdatedSending(false)
    emailToast(result, 'Send Drop-In Clarification (Updated Rate)', handleSendHomeschoolDropInClarificationUpdated)
    if (result.success) {
      setHomeschoolDropInClarificationUpdatedSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setHomeschoolDropInClarificationUpdatedError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearTuitionClarification = async () => {
    if (schoolYearTuitionClarificationSending || !application.g1_email) return
    setSchoolYearTuitionClarificationSending(true)
    setSchoolYearTuitionClarificationError(null)
    const result = await sendSchoolYearTuitionClarificationEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearTuitionClarificationSending(false)
    emailToast(result, 'Send Tuition Clarification (2nd–4th Grade, Founding Rate)', handleSendSchoolYearTuitionClarification)
    if (result.success) {
      setSchoolYearTuitionClarificationSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearTuitionClarificationError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearTuitionClarificationUpdated = async () => {
    if (schoolYearTuitionClarificationUpdatedSending || !application.g1_email) return
    setSchoolYearTuitionClarificationUpdatedSending(true)
    setSchoolYearTuitionClarificationUpdatedError(null)
    const result = await sendSchoolYearTuitionClarificationEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedHomeschoolPricing: true,
    })
    setSchoolYearTuitionClarificationUpdatedSending(false)
    emailToast(result, 'Send Tuition Clarification (2nd–4th Grade, Updated Rate)', handleSendSchoolYearTuitionClarificationUpdated)
    if (result.success) {
      setSchoolYearTuitionClarificationUpdatedSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearTuitionClarificationUpdatedError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearTuitionReminder = async () => {
    if (schoolYearTuitionReminderSending || !application.g1_email) return
    setSchoolYearTuitionReminderSending(true)
    setSchoolYearTuitionReminderError(null)
    const result = await sendSchoolYearTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedTuitionPricing: application.use_updated_tuition_pricing ?? false,
    })
    setSchoolYearTuitionReminderSending(false)
    emailToast(result, 'Send August Tuition Reminder (School Year)', handleSendSchoolYearTuitionReminder)
    if (result.success) {
      setSchoolYearTuitionReminderSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearTuitionReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearSeptemberTuitionReminder = async () => {
    if (schoolYearSeptemberTuitionReminderSending || !application.g1_email) return
    setSchoolYearSeptemberTuitionReminderSending(true)
    setSchoolYearSeptemberTuitionReminderError(null)
    const result = await sendSchoolYearSeptemberTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedTuitionPricing: application.use_updated_tuition_pricing ?? false,
    })
    setSchoolYearSeptemberTuitionReminderSending(false)
    emailToast(result, 'Send September Tuition Reminder (School Year)', handleSendSchoolYearSeptemberTuitionReminder)
    if (result.success) {
      setSchoolYearSeptemberTuitionReminderSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearSeptemberTuitionReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearSeptemberDropInTuitionReminder = async () => {
    if (schoolYearSeptemberDropInTuitionReminderSending || !application.g1_email) return
    setSchoolYearSeptemberDropInTuitionReminderSending(true)
    setSchoolYearSeptemberDropInTuitionReminderError(null)
    const result = await sendSchoolYearSeptemberDropInTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearSeptemberDropInTuitionReminderSending(false)
    emailToast(result, 'Send September Tuition Reminder (Homeschool Drop-In, Founding Rate)', handleSendSchoolYearSeptemberDropInTuitionReminder)
    if (result.success) {
      setSchoolYearSeptemberDropInTuitionReminderSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearSeptemberDropInTuitionReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearSeptemberDropInTuitionReminderUpdated = async () => {
    if (schoolYearSeptemberDropInTuitionReminderUpdatedSending || !application.g1_email) return
    setSchoolYearSeptemberDropInTuitionReminderUpdatedSending(true)
    setSchoolYearSeptemberDropInTuitionReminderUpdatedError(null)
    const result = await sendSchoolYearSeptemberDropInTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedHomeschoolPricing: true,
    })
    setSchoolYearSeptemberDropInTuitionReminderUpdatedSending(false)
    emailToast(result, 'Send September Tuition Reminder (Homeschool Drop-In, Updated Rate)', handleSendSchoolYearSeptemberDropInTuitionReminderUpdated)
    if (result.success) {
      setSchoolYearSeptemberDropInTuitionReminderUpdatedSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearSeptemberDropInTuitionReminderUpdatedError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearOctoberTuitionReminder = async () => {
    if (schoolYearOctoberTuitionReminderSending || !application.g1_email) return
    setSchoolYearOctoberTuitionReminderSending(true)
    setSchoolYearOctoberTuitionReminderError(null)
    const result = await sendSchoolYearOctoberTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedTuitionPricing: application.use_updated_tuition_pricing ?? false,
    })
    setSchoolYearOctoberTuitionReminderSending(false)
    emailToast(result, 'Send October Tuition Reminder (One Week Out, School Year)', handleSendSchoolYearOctoberTuitionReminder)
    if (result.success) {
      setSchoolYearOctoberTuitionReminderSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearOctoberTuitionReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearOctoberDropInTuitionReminder = async () => {
    if (schoolYearOctoberDropInTuitionReminderSending || !application.g1_email) return
    setSchoolYearOctoberDropInTuitionReminderSending(true)
    setSchoolYearOctoberDropInTuitionReminderError(null)
    const result = await sendSchoolYearOctoberDropInTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearOctoberDropInTuitionReminderSending(false)
    emailToast(result, 'Send October Tuition Reminder (One Week Out, Homeschool Drop-In, Founding Rate)', handleSendSchoolYearOctoberDropInTuitionReminder)
    if (result.success) {
      setSchoolYearOctoberDropInTuitionReminderSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearOctoberDropInTuitionReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearOctoberDropInTuitionReminderUpdated = async () => {
    if (schoolYearOctoberDropInTuitionReminderUpdatedSending || !application.g1_email) return
    setSchoolYearOctoberDropInTuitionReminderUpdatedSending(true)
    setSchoolYearOctoberDropInTuitionReminderUpdatedError(null)
    const result = await sendSchoolYearOctoberDropInTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedHomeschoolPricing: true,
    })
    setSchoolYearOctoberDropInTuitionReminderUpdatedSending(false)
    emailToast(result, 'Send October Tuition Reminder (One Week Out, Homeschool Drop-In, Updated Rate)', handleSendSchoolYearOctoberDropInTuitionReminderUpdated)
    if (result.success) {
      setSchoolYearOctoberDropInTuitionReminderUpdatedSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearOctoberDropInTuitionReminderUpdatedError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearOctoberTuitionReminderGeneral = async () => {
    if (schoolYearOctoberTuitionReminderGeneralSending || !application.g1_email) return
    setSchoolYearOctoberTuitionReminderGeneralSending(true)
    setSchoolYearOctoberTuitionReminderGeneralError(null)
    const result = await sendSchoolYearOctoberTuitionReminderGeneralEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearOctoberTuitionReminderGeneralSending(false)
    emailToast(result, 'Send October Tuition Reminder (One Week Out, General — Custom Pricing)', handleSendSchoolYearOctoberTuitionReminderGeneral)
    if (result.success) {
      setSchoolYearOctoberTuitionReminderGeneralSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearOctoberTuitionReminderGeneralError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearOctoberDueSoonTuitionReminder = async () => {
    if (schoolYearOctoberDueSoonTuitionReminderSending || !application.g1_email) return
    setSchoolYearOctoberDueSoonTuitionReminderSending(true)
    setSchoolYearOctoberDueSoonTuitionReminderError(null)
    const result = await sendSchoolYearOctoberDueSoonTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedTuitionPricing: application.use_updated_tuition_pricing ?? false,
    })
    setSchoolYearOctoberDueSoonTuitionReminderSending(false)
    emailToast(result, 'Send October Tuition Reminder — Due Thursday (School Year)', handleSendSchoolYearOctoberDueSoonTuitionReminder)
    if (result.success) {
      setSchoolYearOctoberDueSoonTuitionReminderSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearOctoberDueSoonTuitionReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearOctoberDueSoonDropInTuitionReminder = async () => {
    if (schoolYearOctoberDueSoonDropInTuitionReminderSending || !application.g1_email) return
    setSchoolYearOctoberDueSoonDropInTuitionReminderSending(true)
    setSchoolYearOctoberDueSoonDropInTuitionReminderError(null)
    const result = await sendSchoolYearOctoberDueSoonDropInTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearOctoberDueSoonDropInTuitionReminderSending(false)
    emailToast(result, 'Send October Tuition Reminder — Due Thursday (Homeschool Drop-In, Founding Rate)', handleSendSchoolYearOctoberDueSoonDropInTuitionReminder)
    if (result.success) {
      setSchoolYearOctoberDueSoonDropInTuitionReminderSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearOctoberDueSoonDropInTuitionReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearOctoberDueSoonDropInTuitionReminderUpdated = async () => {
    if (schoolYearOctoberDueSoonDropInTuitionReminderUpdatedSending || !application.g1_email) return
    setSchoolYearOctoberDueSoonDropInTuitionReminderUpdatedSending(true)
    setSchoolYearOctoberDueSoonDropInTuitionReminderUpdatedError(null)
    const result = await sendSchoolYearOctoberDueSoonDropInTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedHomeschoolPricing: true,
    })
    setSchoolYearOctoberDueSoonDropInTuitionReminderUpdatedSending(false)
    emailToast(result, 'Send October Tuition Reminder — Due Thursday (Homeschool Drop-In, Updated Rate)', handleSendSchoolYearOctoberDueSoonDropInTuitionReminderUpdated)
    if (result.success) {
      setSchoolYearOctoberDueSoonDropInTuitionReminderUpdatedSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearOctoberDueSoonDropInTuitionReminderUpdatedError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearOctoberDueSoonTuitionReminderGeneral = async () => {
    if (schoolYearOctoberDueSoonTuitionReminderGeneralSending || !application.g1_email) return
    setSchoolYearOctoberDueSoonTuitionReminderGeneralSending(true)
    setSchoolYearOctoberDueSoonTuitionReminderGeneralError(null)
    const result = await sendSchoolYearOctoberDueSoonTuitionReminderGeneralEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearOctoberDueSoonTuitionReminderGeneralSending(false)
    emailToast(result, 'Send October Tuition Reminder — Due Thursday (General — Custom Pricing)', handleSendSchoolYearOctoberDueSoonTuitionReminderGeneral)
    if (result.success) {
      setSchoolYearOctoberDueSoonTuitionReminderGeneralSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearOctoberDueSoonTuitionReminderGeneralError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearOctoberDueTomorrowTuitionReminderGeneral = async () => {
    if (schoolYearOctoberDueTomorrowTuitionReminderGeneralSending || !application.g1_email) return
    setSchoolYearOctoberDueTomorrowTuitionReminderGeneralSending(true)
    setSchoolYearOctoberDueTomorrowTuitionReminderGeneralError(null)
    const result = await sendSchoolYearOctoberDueTomorrowTuitionReminderGeneralEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearOctoberDueTomorrowTuitionReminderGeneralSending(false)
    emailToast(result, 'Send October Tuition Reminder — Due Tonight at Midnight (General — Custom Pricing)', handleSendSchoolYearOctoberDueTomorrowTuitionReminderGeneral)
    if (result.success) {
      setSchoolYearOctoberDueTomorrowTuitionReminderGeneralSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearOctoberDueTomorrowTuitionReminderGeneralError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearNovemberTuitionReminderGeneral = async () => {
    if (schoolYearNovemberTuitionReminderGeneralSending || !application.g1_email) return
    setSchoolYearNovemberTuitionReminderGeneralSending(true)
    setSchoolYearNovemberTuitionReminderGeneralError(null)
    const result = await sendSchoolYearNovemberTuitionReminderGeneralEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearNovemberTuitionReminderGeneralSending(false)
    emailToast(result, 'Send November Tuition Reminder — Due Sunday in 1 Day (General — Custom Pricing)', handleSendSchoolYearNovemberTuitionReminderGeneral)
    if (result.success) {
      setSchoolYearNovemberTuitionReminderGeneralSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearNovemberTuitionReminderGeneralError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearNovemberDueTonightTuitionReminderGeneral = async () => {
    if (schoolYearNovemberDueTonightTuitionReminderGeneralSending || !application.g1_email) return
    setSchoolYearNovemberDueTonightTuitionReminderGeneralSending(true)
    setSchoolYearNovemberDueTonightTuitionReminderGeneralError(null)
    const result = await sendSchoolYearNovemberDueTonightTuitionReminderGeneralEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearNovemberDueTonightTuitionReminderGeneralSending(false)
    emailToast(result, 'Send November Tuition Reminder — Due Tonight at Midnight (General — Custom Pricing)', handleSendSchoolYearNovemberDueTonightTuitionReminderGeneral)
    if (result.success) {
      setSchoolYearNovemberDueTonightTuitionReminderGeneralSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearNovemberDueTonightTuitionReminderGeneralError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearDecemberTuitionReminderGeneral = async () => {
    if (schoolYearDecemberTuitionReminderGeneralSending || !application.g1_email) return
    setSchoolYearDecemberTuitionReminderGeneralSending(true)
    setSchoolYearDecemberTuitionReminderGeneralError(null)
    const result = await sendSchoolYearDecemberTuitionReminderGeneralEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearDecemberTuitionReminderGeneralSending(false)
    emailToast(result, 'Send December Tuition Reminder — Due This Tuesday (General — Custom Pricing)', handleSendSchoolYearDecemberTuitionReminderGeneral)
    if (result.success) {
      setSchoolYearDecemberTuitionReminderGeneralSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearDecemberTuitionReminderGeneralError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearDecemberDueIn2DaysTuitionReminderGeneral = async () => {
    if (schoolYearDecemberDueIn2DaysTuitionReminderGeneralSending || !application.g1_email) return
    setSchoolYearDecemberDueIn2DaysTuitionReminderGeneralSending(true)
    setSchoolYearDecemberDueIn2DaysTuitionReminderGeneralError(null)
    const result = await sendSchoolYearDecemberDueIn2DaysTuitionReminderGeneralEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearDecemberDueIn2DaysTuitionReminderGeneralSending(false)
    emailToast(result, 'Send December Tuition Reminder — Due Tuesday in 2 Days (General — Custom Pricing)', handleSendSchoolYearDecemberDueIn2DaysTuitionReminderGeneral)
    if (result.success) {
      setSchoolYearDecemberDueIn2DaysTuitionReminderGeneralSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearDecemberDueIn2DaysTuitionReminderGeneralError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearDecemberDueTonightTuitionReminderGeneral = async () => {
    if (schoolYearDecemberDueTonightTuitionReminderGeneralSending || !application.g1_email) return
    setSchoolYearDecemberDueTonightTuitionReminderGeneralSending(true)
    setSchoolYearDecemberDueTonightTuitionReminderGeneralError(null)
    const result = await sendSchoolYearDecemberDueTonightTuitionReminderGeneralEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearDecemberDueTonightTuitionReminderGeneralSending(false)
    emailToast(result, 'Send December Tuition Reminder — Due Tonight at Midnight, Tuesday December 1 (General — Custom Pricing)', handleSendSchoolYearDecemberDueTonightTuitionReminderGeneral)
    if (result.success) {
      setSchoolYearDecemberDueTonightTuitionReminderGeneralSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearDecemberDueTonightTuitionReminderGeneralError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearDecemberOverdueTuitionReminderGeneral = async () => {
    if (schoolYearDecemberOverdueTuitionReminderGeneralSending || !application.g1_email) return
    setSchoolYearDecemberOverdueTuitionReminderGeneralSending(true)
    setSchoolYearDecemberOverdueTuitionReminderGeneralError(null)
    const result = await sendSchoolYearDecemberOverdueTuitionReminderGeneralEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearDecemberOverdueTuitionReminderGeneralSending(false)
    emailToast(result, 'Send December Tuition Reminder — Overdue, Due Tuesday December 1 — Late Fee Tomorrow, December 4 (General — Custom Pricing)', handleSendSchoolYearDecemberOverdueTuitionReminderGeneral)
    if (result.success) {
      setSchoolYearDecemberOverdueTuitionReminderGeneralSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearDecemberOverdueTuitionReminderGeneralError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearDecemberDueTomorrowTuitionReminderGeneral = async () => {
    if (schoolYearDecemberDueTomorrowTuitionReminderGeneralSending || !application.g1_email) return
    setSchoolYearDecemberDueTomorrowTuitionReminderGeneralSending(true)
    setSchoolYearDecemberDueTomorrowTuitionReminderGeneralError(null)
    const result = await sendSchoolYearDecemberDueTomorrowTuitionReminderGeneralEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearDecemberDueTomorrowTuitionReminderGeneralSending(false)
    emailToast(result, 'Send December Tuition Reminder — Due Tomorrow, Tuesday December 1 (General — Custom Pricing)', handleSendSchoolYearDecemberDueTomorrowTuitionReminderGeneral)
    if (result.success) {
      setSchoolYearDecemberDueTomorrowTuitionReminderGeneralSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearDecemberDueTomorrowTuitionReminderGeneralError(result.error ?? 'Failed to send')
    }
  }

  const handleSendAftercareTodayReminder = async () => {
    if (aftercareTodaySending || !application.g1_email) return
    setAftercareTodaySending(true)
    setAftercareTodayError(null)
    const result = await sendAftercareTodayReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setAftercareTodaySending(false)
    emailToast(result, 'Send Aftercare for Today ($35)', handleSendAftercareTodayReminder)
    if (result.success) {
      setAftercareTodaySent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setAftercareTodaySent(false), 3000)
    } else {
      setAftercareTodayError(result.error ?? 'Failed to send')
    }
  }

  const handleSendAftercareDecember17Reminder = async () => {
    if (aftercareDecember17Sending || !application.g1_email) return
    setAftercareDecember17Sending(true)
    setAftercareDecember17Error(null)
    const result = await sendAftercareDecember17ReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setAftercareDecember17Sending(false)
    emailToast(result, 'Send Aftercare for Thursday, December 17 ($35)', handleSendAftercareDecember17Reminder)
    if (result.success) {
      setAftercareDecember17Sent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setAftercareDecember17Sent(false), 3000)
    } else {
      setAftercareDecember17Error(result.error ?? 'Failed to send')
    }
  }

  const handleSendLaborDayReminder = async () => {
    if (laborDayReminderSending || !application.g1_email) return
    setLaborDayReminderSending(true)
    setLaborDayReminderError(null)
    const result = await sendLaborDayReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      email: application.g1_email,
    })
    setLaborDayReminderSending(false)
    emailToast(result, 'Send Labor Day Reminder', handleSendLaborDayReminder)
    if (result.success) {
      setLaborDayReminderSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setLaborDayReminderSent(false), 3000)
    } else {
      setLaborDayReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearTuitionDueTodayReminder = async () => {
    if (schoolYearTuitionDueTodayReminderSending || !application.g1_email) return
    setSchoolYearTuitionDueTodayReminderSending(true)
    setSchoolYearTuitionDueTodayReminderError(null)
    const result = await sendSchoolYearTuitionDueDateTodayReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedTuitionPricing: application.use_updated_tuition_pricing ?? false,
    })
    setSchoolYearTuitionDueTodayReminderSending(false)
    emailToast(result, 'Send August Tuition Due Tonight Reminder (School Year)', handleSendSchoolYearTuitionDueTodayReminder)
    if (result.success) {
      setSchoolYearTuitionDueTodayReminderSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setSchoolYearTuitionDueTodayReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendHomeschoolDropInTuitionReminder = async () => {
    if (homeschoolDropInTuitionReminderSending || !application.g1_email) return
    setHomeschoolDropInTuitionReminderSending(true)
    setHomeschoolDropInTuitionReminderError(null)
    const result = await sendHomeschoolDropInTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setHomeschoolDropInTuitionReminderSending(false)
    emailToast(result, 'Send August Tuition Reminder (Homeschool Drop-In, Founding Rate)', handleSendHomeschoolDropInTuitionReminder)
    if (result.success) {
      setHomeschoolDropInTuitionReminderSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setHomeschoolDropInTuitionReminderError(result.error ?? 'Failed to send')
    }
  }

  const handleSendHomeschoolDropInTuitionReminderUpdated = async () => {
    if (homeschoolDropInTuitionReminderUpdatedSending || !application.g1_email) return
    setHomeschoolDropInTuitionReminderUpdatedSending(true)
    setHomeschoolDropInTuitionReminderUpdatedError(null)
    const result = await sendHomeschoolDropInTuitionReminderEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
      useUpdatedHomeschoolPricing: true,
    })
    setHomeschoolDropInTuitionReminderUpdatedSending(false)
    emailToast(result, 'Send August Tuition Reminder (Homeschool Drop-In, Updated Rate)', handleSendHomeschoolDropInTuitionReminderUpdated)
    if (result.success) {
      setHomeschoolDropInTuitionReminderUpdatedSent(true)
      setEmailThreadKey(k => k + 1)
    } else {
      setHomeschoolDropInTuitionReminderUpdatedError(result.error ?? 'Failed to send')
    }
  }

  const handleSendWeekOneNewsletter = async () => {
    if (weekOneNewsletterSending || !application.g1_email) return
    setWeekOneNewsletterSending(true)
    setWeekOneNewsletterError(null)
    const result = await sendSummerWeekOneNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setWeekOneNewsletterSending(false)
    emailToast(result, 'Send Week One Newsletter', handleSendWeekOneNewsletter)
    if (result.success) {
      setWeekOneNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setWeekOneNewsletterSent(false), 3000)
    } else {
      setWeekOneNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendWeekTwoNewsletter = async () => {
    if (weekTwoNewsletterSending || !application.g1_email) return
    setWeekTwoNewsletterSending(true)
    setWeekTwoNewsletterError(null)
    const result = await sendSummerWeekTwoNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setWeekTwoNewsletterSending(false)
    emailToast(result, 'Send Week Two Newsletter', handleSendWeekTwoNewsletter)
    if (result.success) {
      setWeekTwoNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setWeekTwoNewsletterSent(false), 3000)
    } else {
      setWeekTwoNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendWeekThreeNewsletter = async () => {
    if (weekThreeNewsletterSending || !application.g1_email) return
    setWeekThreeNewsletterSending(true)
    setWeekThreeNewsletterError(null)
    const result = await sendSummerWeekThreeNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setWeekThreeNewsletterSending(false)
    emailToast(result, 'Send Week Three Newsletter', handleSendWeekThreeNewsletter)
    if (result.success) {
      setWeekThreeNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setWeekThreeNewsletterSent(false), 3000)
    } else {
      setWeekThreeNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendWeekFourNewsletter = async () => {
    if (weekFourNewsletterSending || !application.g1_email) return
    setWeekFourNewsletterSending(true)
    setWeekFourNewsletterError(null)
    const result = await sendSummerWeekFourNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setWeekFourNewsletterSending(false)
    emailToast(result, 'Send Week Four Newsletter', handleSendWeekFourNewsletter)
    if (result.success) {
      setWeekFourNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setWeekFourNewsletterSent(false), 3000)
    } else {
      setWeekFourNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendWeekFiveNewsletter = async () => {
    if (weekFiveNewsletterSending || !application.g1_email) return
    setWeekFiveNewsletterSending(true)
    setWeekFiveNewsletterError(null)
    const result = await sendSummerWeekFiveNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setWeekFiveNewsletterSending(false)
    emailToast(result, 'Send Week Five Newsletter', handleSendWeekFiveNewsletter)
    if (result.success) {
      setWeekFiveNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setWeekFiveNewsletterSent(false), 3000)
    } else {
      setWeekFiveNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendWeekSixNewsletter = async () => {
    if (weekSixNewsletterSending || !application.g1_email) return
    setWeekSixNewsletterSending(true)
    setWeekSixNewsletterError(null)
    const result = await sendSummerWeekSixNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setWeekSixNewsletterSending(false)
    emailToast(result, 'Send Week Six Newsletter', handleSendWeekSixNewsletter)
    if (result.success) {
      setWeekSixNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setWeekSixNewsletterSent(false), 3000)
    } else {
      setWeekSixNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendWeekSevenNewsletter = async () => {
    if (weekSevenNewsletterSending || !application.g1_email) return
    setWeekSevenNewsletterSending(true)
    setWeekSevenNewsletterError(null)
    const result = await sendSummerWeekSevenNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setWeekSevenNewsletterSending(false)
    emailToast(result, 'Send Week Seven Newsletter', handleSendWeekSevenNewsletter)
    if (result.success) {
      setWeekSevenNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setWeekSevenNewsletterSent(false), 3000)
    } else {
      setWeekSevenNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendWeekEightNewsletter = async () => {
    if (weekEightNewsletterSending || !application.g1_email) return
    setWeekEightNewsletterSending(true)
    setWeekEightNewsletterError(null)
    const result = await sendSummerWeekEightNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setWeekEightNewsletterSending(false)
    emailToast(result, 'Send Week Eight Newsletter', handleSendWeekEightNewsletter)
    if (result.success) {
      setWeekEightNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setWeekEightNewsletterSent(false), 3000)
    } else {
      setWeekEightNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendWeekElevenNewsletter = async () => {
    if (weekElevenNewsletterSending || !application.g1_email) return
    setWeekElevenNewsletterSending(true)
    setWeekElevenNewsletterError(null)
    const result = await sendSummerWeekElevenNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setWeekElevenNewsletterSending(false)
    emailToast(result, 'Send Week Eleven Newsletter', handleSendWeekElevenNewsletter)
    if (result.success) {
      setWeekElevenNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setWeekElevenNewsletterSent(false), 3000)
    } else {
      setWeekElevenNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendWeekTwelveNewsletter = async () => {
    if (weekTwelveNewsletterSending || !application.g1_email) return
    setWeekTwelveNewsletterSending(true)
    setWeekTwelveNewsletterError(null)
    const result = await sendSummerWeekTwelveNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setWeekTwelveNewsletterSending(false)
    emailToast(result, 'Send Week Twelve Newsletter', handleSendWeekTwelveNewsletter)
    if (result.success) {
      setWeekTwelveNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setWeekTwelveNewsletterSent(false), 3000)
    } else {
      setWeekTwelveNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekOneNewsletter = async () => {
    if (schoolYearWeekOneNewsletterSending || !application.g1_email) return
    setSchoolYearWeekOneNewsletterSending(true)
    setSchoolYearWeekOneNewsletterError(null)
    const result = await sendSchoolYearWeekOneNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekOneNewsletterSending(false)
    emailToast(result, 'Send School Year Week One Newsletter', handleSendSchoolYearWeekOneNewsletter)
    if (result.success) {
      setSchoolYearWeekOneNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekOneNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekOneNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekTwoNewsletter = async () => {
    if (schoolYearWeekTwoNewsletterSending || !application.g1_email) return
    setSchoolYearWeekTwoNewsletterSending(true)
    setSchoolYearWeekTwoNewsletterError(null)
    const result = await sendSchoolYearWeekTwoNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekTwoNewsletterSending(false)
    emailToast(result, 'Send School Year Week Two Newsletter', handleSendSchoolYearWeekTwoNewsletter)
    if (result.success) {
      setSchoolYearWeekTwoNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekTwoNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekTwoNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekThreeNewsletter = async () => {
    if (schoolYearWeekThreeNewsletterSending || !application.g1_email) return
    setSchoolYearWeekThreeNewsletterSending(true)
    setSchoolYearWeekThreeNewsletterError(null)
    const result = await sendSchoolYearWeekThreeNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekThreeNewsletterSending(false)
    emailToast(result, 'Send School Year Week Three Newsletter', handleSendSchoolYearWeekThreeNewsletter)
    if (result.success) {
      setSchoolYearWeekThreeNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekThreeNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekThreeNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekFourNewsletter = async () => {
    if (schoolYearWeekFourNewsletterSending || !application.g1_email) return
    setSchoolYearWeekFourNewsletterSending(true)
    setSchoolYearWeekFourNewsletterError(null)
    const result = await sendSchoolYearWeekFourNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekFourNewsletterSending(false)
    emailToast(result, 'Send School Year Week Four Newsletter', handleSendSchoolYearWeekFourNewsletter)
    if (result.success) {
      setSchoolYearWeekFourNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekFourNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekFourNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekFiveNewsletter = async () => {
    if (schoolYearWeekFiveNewsletterSending || !application.g1_email) return
    setSchoolYearWeekFiveNewsletterSending(true)
    setSchoolYearWeekFiveNewsletterError(null)
    const result = await sendSchoolYearWeekFiveNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekFiveNewsletterSending(false)
    emailToast(result, 'Send School Year Week Five Newsletter', handleSendSchoolYearWeekFiveNewsletter)
    if (result.success) {
      setSchoolYearWeekFiveNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekFiveNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekFiveNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekSixNewsletter = async () => {
    if (schoolYearWeekSixNewsletterSending || !application.g1_email) return
    setSchoolYearWeekSixNewsletterSending(true)
    setSchoolYearWeekSixNewsletterError(null)
    const result = await sendSchoolYearWeekSixNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekSixNewsletterSending(false)
    emailToast(result, 'Send School Year Week Six Newsletter', handleSendSchoolYearWeekSixNewsletter)
    if (result.success) {
      setSchoolYearWeekSixNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekSixNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekSixNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekSevenNewsletter = async () => {
    if (schoolYearWeekSevenNewsletterSending || !application.g1_email) return
    setSchoolYearWeekSevenNewsletterSending(true)
    setSchoolYearWeekSevenNewsletterError(null)
    const result = await sendSchoolYearWeekSevenNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekSevenNewsletterSending(false)
    emailToast(result, 'Send School Year Week Seven Newsletter', handleSendSchoolYearWeekSevenNewsletter)
    if (result.success) {
      setSchoolYearWeekSevenNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekSevenNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekSevenNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekEightNewsletter = async () => {
    if (schoolYearWeekEightNewsletterSending || !application.g1_email) return
    setSchoolYearWeekEightNewsletterSending(true)
    setSchoolYearWeekEightNewsletterError(null)
    const result = await sendSchoolYearWeekEightNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekEightNewsletterSending(false)
    emailToast(result, 'Send School Year Week Eight Newsletter', handleSendSchoolYearWeekEightNewsletter)
    if (result.success) {
      setSchoolYearWeekEightNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekEightNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekEightNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekNineNewsletter = async () => {
    if (schoolYearWeekNineNewsletterSending || !application.g1_email) return
    setSchoolYearWeekNineNewsletterSending(true)
    setSchoolYearWeekNineNewsletterError(null)
    const result = await sendSchoolYearWeekNineNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekNineNewsletterSending(false)
    emailToast(result, 'Send School Year Week Nine Newsletter', handleSendSchoolYearWeekNineNewsletter)
    if (result.success) {
      setSchoolYearWeekNineNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekNineNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekNineNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekTenNewsletter = async () => {
    if (schoolYearWeekTenNewsletterSending || !application.g1_email) return
    setSchoolYearWeekTenNewsletterSending(true)
    setSchoolYearWeekTenNewsletterError(null)
    const result = await sendSchoolYearWeekTenNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekTenNewsletterSending(false)
    emailToast(result, 'Send School Year Week Ten Newsletter', handleSendSchoolYearWeekTenNewsletter)
    if (result.success) {
      setSchoolYearWeekTenNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekTenNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekTenNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekElevenNewsletter = async () => {
    if (schoolYearWeekElevenNewsletterSending || !application.g1_email) return
    setSchoolYearWeekElevenNewsletterSending(true)
    setSchoolYearWeekElevenNewsletterError(null)
    const result = await sendSchoolYearWeekElevenNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekElevenNewsletterSending(false)
    emailToast(result, 'Send School Year Week Eleven Newsletter', handleSendSchoolYearWeekElevenNewsletter)
    if (result.success) {
      setSchoolYearWeekElevenNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekElevenNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekElevenNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekTwelveNewsletter = async () => {
    if (schoolYearWeekTwelveNewsletterSending || !application.g1_email) return
    setSchoolYearWeekTwelveNewsletterSending(true)
    setSchoolYearWeekTwelveNewsletterError(null)
    const result = await sendSchoolYearWeekTwelveNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekTwelveNewsletterSending(false)
    emailToast(result, 'Send School Year Week Twelve Newsletter', handleSendSchoolYearWeekTwelveNewsletter)
    if (result.success) {
      setSchoolYearWeekTwelveNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekTwelveNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekTwelveNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekThirteenNewsletter = async () => {
    if (schoolYearWeekThirteenNewsletterSending || !application.g1_email) return
    setSchoolYearWeekThirteenNewsletterSending(true)
    setSchoolYearWeekThirteenNewsletterError(null)
    const result = await sendSchoolYearWeekThirteenNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekThirteenNewsletterSending(false)
    emailToast(result, 'Send School Year Week Thirteen Newsletter', handleSendSchoolYearWeekThirteenNewsletter)
    if (result.success) {
      setSchoolYearWeekThirteenNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekThirteenNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekThirteenNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekFifteenNewsletter = async () => {
    if (schoolYearWeekFifteenNewsletterSending || !application.g1_email) return
    setSchoolYearWeekFifteenNewsletterSending(true)
    setSchoolYearWeekFifteenNewsletterError(null)
    const result = await sendSchoolYearWeekFifteenNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekFifteenNewsletterSending(false)
    emailToast(result, 'Send School Year Week Fifteen Newsletter', handleSendSchoolYearWeekFifteenNewsletter)
    if (result.success) {
      setSchoolYearWeekFifteenNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekFifteenNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekFifteenNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendSchoolYearWeekSixteenNewsletter = async () => {
    if (schoolYearWeekSixteenNewsletterSending || !application.g1_email) return
    setSchoolYearWeekSixteenNewsletterSending(true)
    setSchoolYearWeekSixteenNewsletterError(null)
    const result = await sendSchoolYearWeekSixteenNewsletterEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      email: application.g1_email,
    })
    setSchoolYearWeekSixteenNewsletterSending(false)
    emailToast(result, 'Send School Year Week Sixteen Newsletter', handleSendSchoolYearWeekSixteenNewsletter)
    if (result.success) {
      setSchoolYearWeekSixteenNewsletterSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setSchoolYearWeekSixteenNewsletterSent(false), 3000)
    } else {
      setSchoolYearWeekSixteenNewsletterError(result.error ?? 'Failed to send')
    }
  }

  const handleSendOpenHouseEnrollment = async () => {
    if (openHouseSending || !application.g1_email) return
    setOpenHouseSending(true)
    setOpenHouseError(null)
    const result = await sendOpenHouseEnrollmentEmail({
      g1FullName: application.g1_full_name ?? '',
      childLegalName: application.child_legal_name ?? '',
      program: application.program,
      email: application.g1_email,
    })
    setOpenHouseSending(false)
    emailToast(result, 'Send Open House Follow-Up', handleSendOpenHouseEnrollment)
    if (result.success) {
      setOpenHouseSent(true)
      setEmailThreadKey(k => k + 1)
      setTimeout(() => setOpenHouseSent(false), 3000)
    } else {
      setOpenHouseError(result.error ?? 'Failed to send')
    }
  }

  const currentTags = application?.admin_tags ?? []

  const handleAddTag = async (tag: string) => {
    if (!tag || currentTags.includes(tag)) { setTagInput(''); return }
    const next = [...currentTags, tag]
    setTagSaving(true)
    setTagError(null)
    const result = await updateApplicationTags(application!.id, next)
    setTagSaving(false)
    if (result.success) {
      onTagsChanged?.(application!.id, next)
      setTagInput('')
    } else {
      setTagError(result.error ?? 'Failed to save')
      toast.show({
        tone: 'error',
        title: `Couldn't save tags · ${who}`,
        message: result.error ?? 'Failed to save',
        action: { label: 'Try again', onClick: () => void handleAddTag(tag) },
      })
    }
  }

  const handleRemoveTag = async (tag: string) => {
    const next = currentTags.filter(t => t !== tag)
    setTagSaving(true)
    setTagError(null)
    const result = await updateApplicationTags(application!.id, next)
    setTagSaving(false)
    if (result.success) {
      onTagsChanged?.(application!.id, next)
    } else {
      setTagError(result.error ?? 'Failed to save')
      toast.show({
        tone: 'error',
        title: `Couldn't save tags · ${who}`,
        message: result.error ?? 'Failed to save',
        action: { label: 'Try again', onClick: () => void handleRemoveTag(tag) },
      })
    }
  }

  const footer = isDenyingMode ? (
    <div className="flex w-full flex-col gap-3">
      <label htmlFor="deny-reason" className="sr-only">Reason for denial</label>
      <textarea
        id="deny-reason"
        value={denyReason}
        onChange={(e) => setDenyReason(e.target.value)}
        placeholder="Enter reason for denial..."
        rows={3}
        className={`${inputCls} resize-none`}
        autoFocus
      />
      {denyError && <p role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{denyError}</p>}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => { setIsDenyingMode(false); setDenyReason(''); setDenyError(null) }}
          className={btnGhostSm}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleDenyConfirm}
          disabled={isDenying || !denyReason.trim()}
          className={btnCoralSm}
        >
          {isDenying ? <Spinner /> : null}
          {isDenying ? 'Denying...' : 'Confirm Deny'}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center gap-2">
      {application.is_active !== false && (
        <button
          type="button"
          onClick={handleDeactivate}
          disabled={isDeactivating}
          className="mr-auto min-h-11 rounded-full px-2 text-sm font-extrabold text-[var(--sf-soft)] underline-offset-4 transition hover:text-[var(--sf-ink)] hover:underline focus-visible:underline focus-visible:outline-none disabled:opacity-50 cursor-pointer"
        >
          {isDeactivating ? 'Marking inactive...' : 'Mark Inactive'}
        </button>
      )}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {approveError && <span role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{approveError}</span>}
        {application.denied && (
          <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold ${TINT_PILL.coral}`}>
            Denied {application.denied_at ? `on ${new Date(application.denied_at).toLocaleDateString()}` : ''}
          </span>
        )}
        <button
          type="button"
          onClick={() => setIsDenyingMode(true)}
          disabled={isActioned}
          className={`${btnGhostSm} !text-[var(--sf-coral-deep)]`}
        >
          {application.denied ? 'Denied' : 'Deny'}
        </button>
        <button
          type="button"
          onClick={handleApprove}
          disabled={isApproving || isActioned}
          className={btnSageSm}
        >
          {isApproving ? <Spinner /> : application.approved ? <CheckIcon className="h-4 w-4" /> : null}
          {isApproving ? 'Approving...' : 'Approve'}
        </button>
      </div>
    </div>
  )

  const notesPanel = (
    <div className="flex flex-col gap-3">
      <label htmlFor="admin-note" className="sr-only">Add a note</label>
      <textarea
        id="admin-note"
        value={newNote}
        onChange={(e) => { setNewNote(e.target.value); setAddNoteError(null) }}
        placeholder="Add a note..."
        rows={3}
        className={`${inputCls} resize-y`}
      />
      <div className="flex items-center justify-between gap-2">
        {addNoteError
          ? <span role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{addNoteError}</span>
          : <span />}
        <button
          type="button"
          onClick={handleAddNote}
          disabled={isAddingNote || !newNote.trim()}
          className={btnSageSm}
        >
          {isAddingNote ? <Spinner /> : null}
          {isAddingNote ? 'Adding...' : 'Add Note'}
        </button>
      </div>
      {notes.length > 0 && (
        <ul className="flex flex-col gap-2">
          {notes.map((note) => (
            <li key={note.id} className="rounded-[18px] bg-[var(--sf-butter)]/45 px-4 py-3">
              <p className="whitespace-pre-wrap text-sm font-semibold text-[var(--sf-ink)]">{note.content}</p>
              <p className="mt-1 text-xs font-bold text-[var(--sf-soft)]">
                {new Date(note.created_at).toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )

  return (
    <AdminSheet
      isOpen={true}
      onClose={onClose}
      title="Application Details"
      icon="📝"
      note={[application.child_legal_name, application.g1_full_name].filter(Boolean).join(' · ') || undefined}
      footer={footer}
      size="wide"
      aside={{
        label: 'Admin Notes',
        icon: '🗒️',
        content: notesPanel,
        attention: newNote.trim().length > 0,
        attentionLabel: 'unsaved note',
      }}
    >
      <div>
        <SheetSection title="Parent Info">
          <SheetField label="Full Name" value={application.g1_full_name} />
          <SheetField label="Email" value={application.g1_email} />
        </SheetSection>

        <SheetSection title="Child Info">
          <SheetField label="Legal Name" value={application.child_legal_name} />
          <SheetField label="Preferred Name" value={application.preferred_name} />
          <SheetField
            label="Date of Birth"
            value={
              application.dob_month && application.dob_day && application.dob_year
                ? `${application.dob_month}/${application.dob_day}/${application.dob_year}`
                : null
            }
          />
          <SheetField label="Age" value={application.child_age} />
          <SheetField label="Grade" value={application.child_grade} />
          <SheetField label="Program" value={formatProgram(application.program)} />
          {(application.program === 'school_year_26_27' || application.program === 'both') && (
            <div className="flex flex-col gap-1.5 pt-1">
              <span className="text-xs font-bold text-[var(--sf-soft)]">
                Full-time tuition:{' '}
                <span className="font-extrabold text-[var(--sf-ink)]">
                  {application.use_updated_tuition_pricing ? 'New rate' : 'Founding rate'} ·{' '}
                  {tuitionPerMonth(!!application.use_updated_tuition_pricing)}
                </span>
              </span>
              <button
                onClick={handleTuitionPricingToggle}
                disabled={isUpdatingTuitionPricing}
                type="button" className="self-start inline-flex min-h-9 items-center rounded-full bg-white px-3.5 text-xs font-extrabold text-[var(--sf-sage-deep)] ring-1 ring-[var(--sf-sage)]/40 transition hover:bg-[var(--sf-mint)]/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-50 cursor-pointer"
              >
                {isUpdatingTuitionPricing
                  ? 'Saving…'
                  : `Switch to ${application.use_updated_tuition_pricing ? 'founding' : 'new'} rate (${tuitionPerMonth(!application.use_updated_tuition_pricing)})`}
              </button>
              {tuitionPricingUpdateError && (
                <span role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{tuitionPricingUpdateError}</span>
              )}
            </div>
          )}
          {application.program === 'homeschool_drop_in' && (
            <div className="flex flex-col gap-2">
              <SheetField label="Drop-In Program" value={formatProgram(application.drop_in_program)} />
              {!isEditingDropIn ? (
                <button
                  onClick={() => { setSelectedDropIn(application.drop_in_program ?? ''); setIsEditingDropIn(true) }}
                  type="button" className="self-start inline-flex min-h-9 items-center rounded-full bg-white px-3.5 text-xs font-extrabold text-[var(--sf-sage-deep)] ring-1 ring-[var(--sf-sage)]/40 transition hover:bg-[var(--sf-mint)]/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-50 cursor-pointer"
                >
                  Edit Drop-In Program
                </button>
              ) : (
                <div className="flex flex-col gap-2">
                  <select
                    value={selectedDropIn}
                    onChange={(e) => setSelectedDropIn(e.target.value)}
                    disabled={isUpdatingDropIn}
                    className={`${inputCls} cursor-pointer disabled:opacity-60`}
                  >
                    <option value="">— select —</option>
                    {withCurrentOption(DROP_IN_PROGRAM_OPTIONS, application.drop_in_program).map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  {dropInUpdateError && <span role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{dropInUpdateError}</span>}
                  <div className="flex gap-2">
                    <button
                      onClick={handleDropInChange}
                      disabled={isUpdatingDropIn || !selectedDropIn || selectedDropIn === application.drop_in_program}
                      type="button" className={btnSageSm}
                    >
                      {isUpdatingDropIn ? 'Saving…' : 'Confirm'}
                    </button>
                    <button
                      onClick={() => { setIsEditingDropIn(false); setSelectedDropIn(application.drop_in_program ?? ''); setDropInUpdateError(null) }}
                      disabled={isUpdatingDropIn}
                      type="button" className={btnGhostSm}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              <div className="flex flex-col gap-1.5 pt-1">
                <span className="text-xs font-bold text-[var(--sf-soft)]">
                  School-year pricing:{' '}
                  <span className="font-extrabold text-[var(--sf-ink)]">
                    {application.use_updated_homeschool_pricing
                      ? 'Updated (tuition page)'
                      : 'Founding family'}
                  </span>
                </span>
                <button
                  onClick={handleHomeschoolPricingToggle}
                  disabled={isUpdatingHomeschoolPricing}
                  type="button" className="self-start inline-flex min-h-9 items-center rounded-full bg-white px-3.5 text-xs font-extrabold text-[var(--sf-sage-deep)] ring-1 ring-[var(--sf-sage)]/40 transition hover:bg-[var(--sf-mint)]/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-50 cursor-pointer"
                >
                  {isUpdatingHomeschoolPricing
                    ? 'Saving…'
                    : application.use_updated_homeschool_pricing
                      ? 'Revert to founding pricing'
                      : 'Use updated homeschool pricing'}
                </button>
                {homeschoolPricingUpdateError && (
                  <span role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{homeschoolPricingUpdateError}</span>
                )}
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2">
              {!isEditingProgram ? (
                <button
                  onClick={() => { setSelectedProgram(application.program ?? ''); setIsEditingProgram(true) }}
                  type="button" className="self-start inline-flex min-h-9 items-center rounded-full bg-white px-3.5 text-xs font-extrabold text-[var(--sf-sage-deep)] ring-1 ring-[var(--sf-sage)]/40 transition hover:bg-[var(--sf-mint)]/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-50 cursor-pointer"
                >
                  Edit Program
                </button>
              ) : (
                <div className="flex flex-col gap-2">
                  <select
                    value={selectedProgram}
                    onChange={(e) => setSelectedProgram(e.target.value)}
                    disabled={isUpdatingProgram}
                    className={`${inputCls} cursor-pointer disabled:opacity-60`}
                  >
                    {withCurrentOption(PROGRAM_OPTIONS, application.program).map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label} — {PROGRAM_FEES[value] ?? 'varies'}
                      </option>
                    ))}
                  </select>
                  {programUpdateError && <span role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{programUpdateError}</span>}
                  <div className="flex gap-2">
                    <button
                      onClick={handleProgramChange}
                      disabled={isUpdatingProgram || selectedProgram === application.program}
                      type="button" className={btnSageSm}
                    >
                      {isUpdatingProgram ? 'Saving…' : 'Confirm'}
                    </button>
                    <button
                      onClick={() => { setIsEditingProgram(false); setSelectedProgram(application.program ?? ''); setProgramUpdateError(null) }}
                      disabled={isUpdatingProgram}
                      type="button" className={btnGhostSm}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
        </SheetSection>

        <SheetSection title="Address">
          <SheetField label="Street" value={application.address_street} />
          <SheetField label="City" value={application.address_city} />
          <SheetField label="State" value={application.address_state} />
          <SheetField label="ZIP" value={application.address_zip} />
        </SheetSection>

        <SheetSection title="Health">
          <SheetField label="Has Allergies" value={application.has_allergies} />
          <SheetField label="Allergies Description" value={application.allergies_description} />
          <SheetField label="Has Medical Conditions" value={application.has_medical_conditions} />
          <SheetField label="Medical Conditions Description" value={application.medical_conditions_description} />
          <SheetField label="Has Emergency Medications" value={application.has_emergency_medications} />
          <SheetField label="Emergency Medications Description" value={application.emergency_medications_description} />
          <SheetField label="Needs Aide" value={application.needs_aide} />
          <SheetField label="Aide Description" value={application.needs_aide_description} />
          <SheetField label="Activities to Avoid" value={application.activities_to_avoid} />
          <SheetField label="Dysregulation Response" value={application.dysregulation_response} />
          <SheetField label="Regulation Strategies" value={application.regulation_strategies} />
          <SheetField label="History Flags" value={application.history_flags} />
          <SheetField label="History Explanation" value={application.history_explanation} />
          <SheetField label="Has Custody Orders" value={application.has_custody_orders} />
          <SheetField label="Custody Orders Description" value={application.custody_orders_description} />
        </SheetSection>

        <SheetSection title="Background">
          <SheetField label="Previously Homeschooled" value={application.is_homeschooled} />
          <SheetField label="Homeschool Explanation" value={application.homeschool_explanation} />
          <SheetField label="Previous Schools" value={application.previous_schools} />
          <SheetField label="Previous Schools List" value={application.previous_schools_list} />
          <SheetField label="Special Interests" value={application.special_interests} />
          <SheetField label="Learning Style" value={application.learning_style} />
          <SheetField label="Strengths & Interests" value={application.strengths_interests} />
          <SheetField label="Current Challenges" value={application.current_challenges} />
        </SheetSection>

        <SheetSection title="Guardian 1">
          <SheetField label="Name" value={application.g1_full_name} />
          <SheetField label="Relationship" value={application.g1_relationship} />
          <SheetField label="Cell Phone" value={application.g1_cell_phone} />
          <SheetField label="Work Phone" value={application.g1_work_phone} />
          <SheetField label="Email" value={application.g1_email} />
          <SheetField label="Has Custody" value={application.g1_has_custody} />
          <SheetField label="Lives with Child" value={application.g1_lives_with_child} />
          <SheetField label="Preferred Contact" value={application.g1_preferred_contact} />
        </SheetSection>

        <SheetSection title="Guardian 2">
          <SheetField label="Name" value={application.g2_full_name} />
          <SheetField label="Relationship" value={application.g2_relationship} />
          <SheetField label="Cell Phone" value={application.g2_cell_phone} />
          <SheetField label="Work Phone" value={application.g2_work_phone} />
          <SheetField label="Email" value={application.g2_email} />
          <SheetField label="Has Custody" value={application.g2_has_custody} />
          <SheetField label="Lives with Child" value={application.g2_lives_with_child} />
          <SheetField label="Preferred Contact" value={application.g2_preferred_contact} />
        </SheetSection>

        {application.approved && (
          enrollmentLoading ? (
            <div className="mb-4 flex flex-col gap-2.5" role="status" aria-label="Loading enrollment">
              <Skeleton className="h-24 w-full rounded-[24px]" />
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-[20px]" />
              ))}
            </div>
          ) : enrollmentData ? (
            <EnrollmentProgressCard
              apps={siblingApps}
              signaturesByStudent={enrollmentData.signaturesByStudent}
              immunizationFileCountByStudent={enrollmentData.immunizationFileCountByStudent}
              registrationFeePaidByStudent={enrollmentData.registrationFeePaidByStudent}
              initialActiveStudentId={application.student_id ?? undefined}
              onItemClick={(itemId, studentId) => {
                onItemClick(itemId, studentId, enrollmentData ? { ...enrollmentData, siblingApps } : null)
              }}
            />
          ) : null
        )}

        {application.status === 'enrolled' && application.student_id && (
          <a
            href={`/admin/enrollment-summary/${application.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btnGhostSm} mb-4 w-fit`}
          >
            <span aria-hidden="true">⬇️</span>
            Download Enrollment Summary
          </a>
        )}

        {application.approved && application.status !== 'enrolled' && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleEnroll}
              disabled={isEnrolling}
              className={btnGhostSm}
            >
              {isEnrolling ? <Spinner /> : null}
              {isEnrolling ? 'Enrolling…' : 'Mark as Enrolled'}
            </button>
            {enrollError && <span role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{enrollError}</span>}
          </div>
        )}

        {application.approved && application.student_id && (
          <SheetSection title="Health Info Forms">
            <SheetFileList
              loading={isLoadingHealthForms}
              files={healthForms.map((f) => ({ key: `forms/${application.student_id}/${f.name}`, name: f.name.replace(/^\d+-/, '') }))}
              onOpen={(path) => void handleHealthFormDownload(path)}
              openingKey={loadingHealthFormPreviewPath}
              onDelete={(path) => void handleHealthFormDelete(path)}
              deletingKey={deletingHealthFormPath}
              onUpload={(file) => void handleHealthFormUpload(file)}
              uploading={isUploadingHealthForm}
              max={MAX_HEALTH_FORM_FILES}
              accept=".pdf,.jpg,.jpeg,.png,.webp,.heic"
              hint="PDF, JPEG, PNG, WEBP, HEIC · max 10 MB"
              error={healthFormError}
            />
          </SheetSection>
        )}

        <SheetSection title="Tags">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preset tags">
            {PRESET_TAGS.map(tag => {
              const active = currentTags.includes(tag)
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => active ? handleRemoveTag(tag) : handleAddTag(tag)}
                  disabled={tagSaving}
                  className={`inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-50 cursor-pointer ${
                    active ? `${TINT_PILL[tagTint(tag)]} ring-2 ring-current/30` : 'bg-white text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/10 hover:text-[var(--sf-ink)]'
                  }`}
                >
                  {active ? <CheckIcon className="h-3 w-3" /> : null}
                  {tag}
                </button>
              )
            })}
          </div>
          {currentTags.filter(t => !PRESET_TAGS.includes(t)).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {currentTags.filter(t => !PRESET_TAGS.includes(t)).map(tag => (
                <TagChip key={tag} tag={tag} onRemove={() => handleRemoveTag(tag)} disabled={tagSaving} />
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <label htmlFor="custom-app-tag" className="sr-only">Custom tag</label>
            <input
              id="custom-app-tag"
              type="text"
              value={tagInput}
              onChange={e => setTagInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag(tagInput.trim()) } }}
              placeholder="Custom tag…"
              className={inputCls}
            />
            <button
              type="button"
              onClick={() => handleAddTag(tagInput.trim())}
              disabled={tagSaving || !tagInput.trim()}
              className={`${btnSageSm} shrink-0`}
            >
              {tagSaving ? <Spinner /> : 'Add'}
            </button>
          </div>
          {tagError && <p role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{tagError}</p>}
        </SheetSection>

        {application.approved && application.g1_email && (
          <SheetSection title="Outreach">
            <PillTabs
              label="Outreach emails"
              size="sm"
              value={outreachTab}
              onChange={setOutreachTab}
              className="!mx-0 !px-0"
              options={[
                { value: 'enrollment', label: 'Enrollment' },
                { value: 'summer', label: 'Summer' },
                { value: 'newsletters', label: 'Newsletters' },
                { value: 'schoolYear', label: 'School Year' },
                { value: 'other', label: 'Other' },
              ]}
            />
            <div className="flex flex-col gap-2">
              {outreachTab === 'enrollment' && <>
                <SendButton label="Send Reg Fee Confirmation" sending={regFeeSending} sent={regFeeSent} error={regFeeError} onClick={handleSendRegFeeConfirmation} />
                <SendButton label="Send Enrollment Reminder" sending={reminderSending} sent={reminderSent} error={reminderError} onClick={handleSendEnrollmentReminder} />
                <SendButton label="Send Enrollment Reminder 2" sending={reminder2Sending} sent={reminder2Sent} error={reminder2Error} onClick={handleSendEnrollmentReminder2} />
                <SendButton label="Send Enrollment Reminder 3" sending={reminder3Sending} sent={reminder3Sent} error={reminder3Error} onClick={handleSendEnrollmentReminder3} />
                <SendButton label="Send Enrollment Checklist Reminder (Aug 17)" sending={checklistDeadlineReminderSending} sent={checklistDeadlineReminderSent} error={checklistDeadlineReminderError} onClick={handleSendEnrollmentChecklistDeadlineReminder} />
                <SendButton label="Send Enrollment Confirmation" sending={confirmationSending} sent={confirmationSent} error={confirmationError} onClick={handleSendEnrollmentConfirmation} />
                <SendButton label="Send Info Session Invite" sending={infoSessionSending} sent={infoSessionSent} error={infoSessionError} onClick={handleSendInfoSessionInvite} />
                <SendButton label="Send Open House Follow-Up" sending={openHouseSending} sent={openHouseSent} error={openHouseError} onClick={handleSendOpenHouseEnrollment} />
                {application.program === 'homeschool_drop_in' && (<>
                  <SendButton label="Send Drop-In Payment Confirmation" sending={dropInConfirmSending} sent={dropInConfirmSent} error={dropInConfirmError} onClick={handleSendDropInConfirmation} />
                  <SendButton label="Send Drop-In Clarification (Founding Rate)" sending={homeschoolDropInClarificationSending} sent={homeschoolDropInClarificationSent} error={homeschoolDropInClarificationError} onClick={handleSendHomeschoolDropInClarification} />
                  <SendButton label="Send Drop-In Clarification (Updated Rate)" sending={homeschoolDropInClarificationUpdatedSending} sent={homeschoolDropInClarificationUpdatedSent} error={homeschoolDropInClarificationUpdatedError} onClick={handleSendHomeschoolDropInClarificationUpdated} />
                </>)}
              </>}

              {outreachTab === 'summer' && <>
                <SendButton label="Send School Year Commitment Request" sending={schoolYearCommitmentSending} sent={schoolYearCommitmentSent} error={schoolYearCommitmentError} onClick={handleSendSchoolYearCommitment} />
                <SendButton label="Send Summer Week Selection" sending={summerTuitionSending} sent={summerTuitionSent} error={summerTuitionError} onClick={handleSendPaySummerTuition} />
                <SendButton label="Send Summer Week Selection 2" sending={summerTuition2Sending} sent={summerTuition2Sent} error={summerTuition2Error} onClick={handleSendPaySummerTuition2} />
                <SendButton label="Send Summer Welcome" sending={summerWelcomeSending} sent={summerWelcomeSent} error={summerWelcomeError} onClick={handleSendSummerWelcome} />
                <SendButton label="Send Summer Tuition Confirmation" sending={summerTuitionConfirmSending} sent={summerTuitionConfirmSent} error={summerTuitionConfirmError} onClick={handleSendSummerTuitionConfirmation} />
                <SendButton label="Send Summer Tuition Due Date Reminder" sending={tuitionDueSending} sent={tuitionDueSent} error={tuitionDueError} onClick={handleSendTuitionDueReminder} />
                <SendButton label="Send Tuition Due Today Reminder" sending={tuitionDueTodaySending} sent={tuitionDueTodaySent} error={tuitionDueTodayError} onClick={handleSendTuitionDueTodayReminder} />
                <SendButton label="Send Summer Starting Soon" sending={summerStartingSending} sent={summerStartingSent} error={summerStartingError} onClick={handleSendSummerStarting} />
                <SendButton label="Send Summer First Day" sending={summerFirstDaySending} sent={summerFirstDaySent} error={summerFirstDayError} onClick={handleSendSummerFirstDay} />
              </>}

              {outreachTab === 'newsletters' && <>
                <SendButton label="Send Week One Newsletter" sending={weekOneNewsletterSending} sent={weekOneNewsletterSent} error={weekOneNewsletterError} onClick={handleSendWeekOneNewsletter} />
                <SendButton label="Send Week Two Newsletter" sending={weekTwoNewsletterSending} sent={weekTwoNewsletterSent} error={weekTwoNewsletterError} onClick={handleSendWeekTwoNewsletter} />
                <SendButton label="Send Week Three Newsletter" sending={weekThreeNewsletterSending} sent={weekThreeNewsletterSent} error={weekThreeNewsletterError} onClick={handleSendWeekThreeNewsletter} />
                <SendButton label="Send Week Four Newsletter" sending={weekFourNewsletterSending} sent={weekFourNewsletterSent} error={weekFourNewsletterError} onClick={handleSendWeekFourNewsletter} />
                <SendButton label="Send Week Five Newsletter" sending={weekFiveNewsletterSending} sent={weekFiveNewsletterSent} error={weekFiveNewsletterError} onClick={handleSendWeekFiveNewsletter} />
                <SendButton label="Send Week Six Newsletter" sending={weekSixNewsletterSending} sent={weekSixNewsletterSent} error={weekSixNewsletterError} onClick={handleSendWeekSixNewsletter} />
                <SendButton label="Send Week Seven Newsletter" sending={weekSevenNewsletterSending} sent={weekSevenNewsletterSent} error={weekSevenNewsletterError} onClick={handleSendWeekSevenNewsletter} />
                <SendButton label="Send Week Eight Newsletter" sending={weekEightNewsletterSending} sent={weekEightNewsletterSent} error={weekEightNewsletterError} onClick={handleSendWeekEightNewsletter} />
                <SendButton label="Send Week Eleven Newsletter" sending={weekElevenNewsletterSending} sent={weekElevenNewsletterSent} error={weekElevenNewsletterError} onClick={handleSendWeekElevenNewsletter} />
                <SendButton label="Send Week Twelve Newsletter" sending={weekTwelveNewsletterSending} sent={weekTwelveNewsletterSent} error={weekTwelveNewsletterError} onClick={handleSendWeekTwelveNewsletter} />
              </>}

              {outreachTab === 'schoolYear' && <>
                <SendButton label="Send Aftercare for Today ($35)" sending={aftercareTodaySending} sent={aftercareTodaySent} error={aftercareTodayError} onClick={handleSendAftercareTodayReminder} disabled={aftercareTodaySending || aftercareTodaySent || !application?.g1_email} title={!application?.g1_email ? 'No parent email on file' : undefined} />
                <SendButton label="Send Aftercare for Thursday, December 17 ($35)" sending={aftercareDecember17Sending} sent={aftercareDecember17Sent} error={aftercareDecember17Error} onClick={handleSendAftercareDecember17Reminder} disabled={aftercareDecember17Sending || aftercareDecember17Sent || !application?.g1_email} title={!application?.g1_email ? 'No parent email on file' : undefined} />
                <SendButton label="Send School Year Week One Newsletter" sending={schoolYearWeekOneNewsletterSending} sent={schoolYearWeekOneNewsletterSent} error={schoolYearWeekOneNewsletterError} onClick={handleSendSchoolYearWeekOneNewsletter} />
                <SendButton label="Send School Year Week Two Newsletter" sending={schoolYearWeekTwoNewsletterSending} sent={schoolYearWeekTwoNewsletterSent} error={schoolYearWeekTwoNewsletterError} onClick={handleSendSchoolYearWeekTwoNewsletter} />
                <SendButton label="Send School Year Week Three Newsletter" sending={schoolYearWeekThreeNewsletterSending} sent={schoolYearWeekThreeNewsletterSent} error={schoolYearWeekThreeNewsletterError} onClick={handleSendSchoolYearWeekThreeNewsletter} />
                <SendButton label="Send School Year Week Four Newsletter" sending={schoolYearWeekFourNewsletterSending} sent={schoolYearWeekFourNewsletterSent} error={schoolYearWeekFourNewsletterError} onClick={handleSendSchoolYearWeekFourNewsletter} />
                <SendButton label="Send School Year Week Five Newsletter" sending={schoolYearWeekFiveNewsletterSending} sent={schoolYearWeekFiveNewsletterSent} error={schoolYearWeekFiveNewsletterError} onClick={handleSendSchoolYearWeekFiveNewsletter} />
                <SendButton label="Send School Year Week Six Newsletter" sending={schoolYearWeekSixNewsletterSending} sent={schoolYearWeekSixNewsletterSent} error={schoolYearWeekSixNewsletterError} onClick={handleSendSchoolYearWeekSixNewsletter} />
                <SendButton label="Send School Year Week Seven Newsletter" sending={schoolYearWeekSevenNewsletterSending} sent={schoolYearWeekSevenNewsletterSent} error={schoolYearWeekSevenNewsletterError} onClick={handleSendSchoolYearWeekSevenNewsletter} />
                <SendButton label="Send School Year Week Eight Newsletter" sending={schoolYearWeekEightNewsletterSending} sent={schoolYearWeekEightNewsletterSent} error={schoolYearWeekEightNewsletterError} onClick={handleSendSchoolYearWeekEightNewsletter} />
                <SendButton label="Send School Year Week Nine Newsletter" sending={schoolYearWeekNineNewsletterSending} sent={schoolYearWeekNineNewsletterSent} error={schoolYearWeekNineNewsletterError} onClick={handleSendSchoolYearWeekNineNewsletter} />
                <SendButton label="Send School Year Week Ten Newsletter" sending={schoolYearWeekTenNewsletterSending} sent={schoolYearWeekTenNewsletterSent} error={schoolYearWeekTenNewsletterError} onClick={handleSendSchoolYearWeekTenNewsletter} />
                <SendButton label="Send School Year Week Eleven Newsletter" sending={schoolYearWeekElevenNewsletterSending} sent={schoolYearWeekElevenNewsletterSent} error={schoolYearWeekElevenNewsletterError} onClick={handleSendSchoolYearWeekElevenNewsletter} />
                <SendButton label="Send School Year Week Twelve Newsletter" sending={schoolYearWeekTwelveNewsletterSending} sent={schoolYearWeekTwelveNewsletterSent} error={schoolYearWeekTwelveNewsletterError} onClick={handleSendSchoolYearWeekTwelveNewsletter} />
                <SendButton label="Send School Year Week Thirteen Newsletter" sending={schoolYearWeekThirteenNewsletterSending} sent={schoolYearWeekThirteenNewsletterSent} error={schoolYearWeekThirteenNewsletterError} onClick={handleSendSchoolYearWeekThirteenNewsletter} />
                <SendButton label="Send School Year Week Fifteen Newsletter" sending={schoolYearWeekFifteenNewsletterSending} sent={schoolYearWeekFifteenNewsletterSent} error={schoolYearWeekFifteenNewsletterError} onClick={handleSendSchoolYearWeekFifteenNewsletter} />
                <SendButton label="Send School Year Week Sixteen Newsletter" sending={schoolYearWeekSixteenNewsletterSending} sent={schoolYearWeekSixteenNewsletterSent} error={schoolYearWeekSixteenNewsletterError} onClick={handleSendSchoolYearWeekSixteenNewsletter} />
                <SendButton label="Send September Tuition Reminder (School Year)" sending={schoolYearSeptemberTuitionReminderSending} sent={schoolYearSeptemberTuitionReminderSent} error={schoolYearSeptemberTuitionReminderError} onClick={handleSendSchoolYearSeptemberTuitionReminder} />
                <SendButton label="Send September Tuition Reminder (Homeschool Drop-In, Founding Rate)" sending={schoolYearSeptemberDropInTuitionReminderSending} sent={schoolYearSeptemberDropInTuitionReminderSent} error={schoolYearSeptemberDropInTuitionReminderError} onClick={handleSendSchoolYearSeptemberDropInTuitionReminder} />
                <SendButton label="Send September Tuition Reminder (Homeschool Drop-In, Updated Rate)" sending={schoolYearSeptemberDropInTuitionReminderUpdatedSending} sent={schoolYearSeptemberDropInTuitionReminderUpdatedSent} error={schoolYearSeptemberDropInTuitionReminderUpdatedError} onClick={handleSendSchoolYearSeptemberDropInTuitionReminderUpdated} />
                <SendButton label="Send October Tuition Reminder (One Week Out, School Year)" sending={schoolYearOctoberTuitionReminderSending} sent={schoolYearOctoberTuitionReminderSent} error={schoolYearOctoberTuitionReminderError} onClick={handleSendSchoolYearOctoberTuitionReminder} />
                <SendButton label="Send October Tuition Reminder (One Week Out, Homeschool Drop-In, Founding Rate)" sending={schoolYearOctoberDropInTuitionReminderSending} sent={schoolYearOctoberDropInTuitionReminderSent} error={schoolYearOctoberDropInTuitionReminderError} onClick={handleSendSchoolYearOctoberDropInTuitionReminder} />
                <SendButton label="Send October Tuition Reminder (One Week Out, Homeschool Drop-In, Updated Rate)" sending={schoolYearOctoberDropInTuitionReminderUpdatedSending} sent={schoolYearOctoberDropInTuitionReminderUpdatedSent} error={schoolYearOctoberDropInTuitionReminderUpdatedError} onClick={handleSendSchoolYearOctoberDropInTuitionReminderUpdated} />
                <SendButton label="Send October Tuition Reminder (One Week Out, General — Custom Pricing)" sending={schoolYearOctoberTuitionReminderGeneralSending} sent={schoolYearOctoberTuitionReminderGeneralSent} error={schoolYearOctoberTuitionReminderGeneralError} onClick={handleSendSchoolYearOctoberTuitionReminderGeneral} />
                <SendButton label="Send October Tuition Reminder — Due Thursday (School Year)" sending={schoolYearOctoberDueSoonTuitionReminderSending} sent={schoolYearOctoberDueSoonTuitionReminderSent} error={schoolYearOctoberDueSoonTuitionReminderError} onClick={handleSendSchoolYearOctoberDueSoonTuitionReminder} />
                <SendButton label="Send October Tuition Reminder — Due Thursday (Homeschool Drop-In, Founding Rate)" sending={schoolYearOctoberDueSoonDropInTuitionReminderSending} sent={schoolYearOctoberDueSoonDropInTuitionReminderSent} error={schoolYearOctoberDueSoonDropInTuitionReminderError} onClick={handleSendSchoolYearOctoberDueSoonDropInTuitionReminder} />
                <SendButton label="Send October Tuition Reminder — Due Thursday (Homeschool Drop-In, Updated Rate)" sending={schoolYearOctoberDueSoonDropInTuitionReminderUpdatedSending} sent={schoolYearOctoberDueSoonDropInTuitionReminderUpdatedSent} error={schoolYearOctoberDueSoonDropInTuitionReminderUpdatedError} onClick={handleSendSchoolYearOctoberDueSoonDropInTuitionReminderUpdated} />
                <SendButton label="Send October Tuition Reminder — Due Thursday (General — Custom Pricing)" sending={schoolYearOctoberDueSoonTuitionReminderGeneralSending} sent={schoolYearOctoberDueSoonTuitionReminderGeneralSent} error={schoolYearOctoberDueSoonTuitionReminderGeneralError} onClick={handleSendSchoolYearOctoberDueSoonTuitionReminderGeneral} />
                <SendButton label="Send October Tuition Reminder — Due Tonight at Midnight (General — Custom Pricing)" sending={schoolYearOctoberDueTomorrowTuitionReminderGeneralSending} sent={schoolYearOctoberDueTomorrowTuitionReminderGeneralSent} error={schoolYearOctoberDueTomorrowTuitionReminderGeneralError} onClick={handleSendSchoolYearOctoberDueTomorrowTuitionReminderGeneral} />
                <SendButton label="Send November Tuition Reminder — Due Sunday in 1 Day (General — Custom Pricing)" sending={schoolYearNovemberTuitionReminderGeneralSending} sent={schoolYearNovemberTuitionReminderGeneralSent} error={schoolYearNovemberTuitionReminderGeneralError} onClick={handleSendSchoolYearNovemberTuitionReminderGeneral} />
                <SendButton label="Send November Tuition Reminder — Due Tonight at Midnight (General — Custom Pricing)" sending={schoolYearNovemberDueTonightTuitionReminderGeneralSending} sent={schoolYearNovemberDueTonightTuitionReminderGeneralSent} error={schoolYearNovemberDueTonightTuitionReminderGeneralError} onClick={handleSendSchoolYearNovemberDueTonightTuitionReminderGeneral} />
                <SendButton label="Send December Tuition Reminder — Due This Tuesday (General — Custom Pricing)" sending={schoolYearDecemberTuitionReminderGeneralSending} sent={schoolYearDecemberTuitionReminderGeneralSent} error={schoolYearDecemberTuitionReminderGeneralError} onClick={handleSendSchoolYearDecemberTuitionReminderGeneral} />
                <SendButton label="Send December Tuition Reminder — Due Tuesday in 2 Days (General — Custom Pricing)" sending={schoolYearDecemberDueIn2DaysTuitionReminderGeneralSending} sent={schoolYearDecemberDueIn2DaysTuitionReminderGeneralSent} error={schoolYearDecemberDueIn2DaysTuitionReminderGeneralError} onClick={handleSendSchoolYearDecemberDueIn2DaysTuitionReminderGeneral} />
                <SendButton label="Send December Tuition Reminder — Due Tomorrow, Tuesday December 1 (General — Custom Pricing)" sending={schoolYearDecemberDueTomorrowTuitionReminderGeneralSending} sent={schoolYearDecemberDueTomorrowTuitionReminderGeneralSent} error={schoolYearDecemberDueTomorrowTuitionReminderGeneralError} onClick={handleSendSchoolYearDecemberDueTomorrowTuitionReminderGeneral} />
                <SendButton label="Send December Tuition Reminder — Due Tonight at Midnight, Tuesday December 1 (General — Custom Pricing)" sending={schoolYearDecemberDueTonightTuitionReminderGeneralSending} sent={schoolYearDecemberDueTonightTuitionReminderGeneralSent} error={schoolYearDecemberDueTonightTuitionReminderGeneralError} onClick={handleSendSchoolYearDecemberDueTonightTuitionReminderGeneral} />
                <SendButton label="Send December Tuition Reminder — Overdue, Due Tuesday December 1 — Late Fee Tomorrow, December 4 (General — Custom Pricing)" sending={schoolYearDecemberOverdueTuitionReminderGeneralSending} sent={schoolYearDecemberOverdueTuitionReminderGeneralSent} error={schoolYearDecemberOverdueTuitionReminderGeneralError} onClick={handleSendSchoolYearDecemberOverdueTuitionReminderGeneral} />
                <SendButton label="Send Labor Day Reminder" sending={laborDayReminderSending} sent={laborDayReminderSent} error={laborDayReminderError} onClick={handleSendLaborDayReminder} />
              </>}

              {outreachTab === 'other' && <>
                <SendButton label="Send Free Friday Announcement" sending={freeFridaySending} sent={freeFridaySent} error={freeFridayError} onClick={handleSendFreeFriday} />
                <SendButton label="Send Fun Friday Confirmation" sending={funFridayConfirmSending} sent={funFridayConfirmSent} error={funFridayConfirmError} onClick={handleSendFunFridayConfirmation} />
                <SendButton label="Send Google Review Incentive" sending={googleReviewSending} sent={googleReviewSent} error={googleReviewError} onClick={handleSendGoogleReviewIncentive} />
                <SendButton label="Send Meet Miss Joy Invite" sending={meetJoySending} sent={meetJoySent} error={meetJoyError} onClick={handleSendMeetJoy} />
                <SendButton label="Send Meet Miss Joy Reminder" sending={meetJoyReminderSending} sent={meetJoyReminderSent} error={meetJoyReminderError} onClick={handleSendMeetJoyReminder} />
                <SendButton label="Send Activity Preference Reminder" sending={activityPrefReminderSending} sent={activityPrefReminderSent} error={activityPrefReminderError} onClick={handleSendActivityPrefReminder} disabled={activityPrefReminderSending || activityPrefReminderSent || !application?.g1_email || !application?.student_id} title={!application?.g1_email ? 'No parent email on file' : !application?.student_id ? 'Student not enrolled yet' : undefined} />
                <SendButton label="Send PTC Reschedule Email" sending={ptcRescheduleSending} sent={ptcRescheduleSent} error={ptcRescheduleError} onClick={handleSendPtcReschedule} disabled={ptcRescheduleSending || ptcRescheduleSent || !application?.g1_email} title={!application?.g1_email ? 'No parent email on file' : undefined} />
                <SendButton label="Send Community Garden Day Invite" sending={gardenDayInviteSending} sent={gardenDayInviteSent} error={gardenDayInviteError} onClick={handleSendGardenDayInvite} />
                <SendButton label="Send School Year Tuition Info (Founding Rate)" sending={schoolYearTuitionInfoSending} sent={schoolYearTuitionInfoSent} error={schoolYearTuitionInfoError} onClick={handleSendSchoolYearTuitionInfo} />
                <SendButton label="Send School Year Tuition Info (Updated Rate)" sending={schoolYearTuitionInfoUpdatedSending} sent={schoolYearTuitionInfoUpdatedSent} error={schoolYearTuitionInfoUpdatedError} onClick={handleSendSchoolYearTuitionInfoUpdated} />
                <SendButton label="Send Tuition Clarification (2nd–4th Grade, Founding Rate)" sending={schoolYearTuitionClarificationSending} sent={schoolYearTuitionClarificationSent} error={schoolYearTuitionClarificationError} onClick={handleSendSchoolYearTuitionClarification} />
                <SendButton label="Send Tuition Clarification (2nd–4th Grade, Updated Rate)" sending={schoolYearTuitionClarificationUpdatedSending} sent={schoolYearTuitionClarificationUpdatedSent} error={schoolYearTuitionClarificationUpdatedError} onClick={handleSendSchoolYearTuitionClarificationUpdated} />
                <SendButton label="Send August Tuition Reminder (School Year)" sending={schoolYearTuitionReminderSending} sent={schoolYearTuitionReminderSent} error={schoolYearTuitionReminderError} onClick={handleSendSchoolYearTuitionReminder} />
                <SendButton label="Send August Tuition Due Tonight Reminder (School Year)" sending={schoolYearTuitionDueTodayReminderSending} sent={schoolYearTuitionDueTodayReminderSent} error={schoolYearTuitionDueTodayReminderError} onClick={handleSendSchoolYearTuitionDueTodayReminder} />
                <SendButton label="Send August Tuition Reminder (Homeschool Drop-In, Founding Rate)" sending={homeschoolDropInTuitionReminderSending} sent={homeschoolDropInTuitionReminderSent} error={homeschoolDropInTuitionReminderError} onClick={handleSendHomeschoolDropInTuitionReminder} />
                <SendButton label="Send August Tuition Reminder (Homeschool Drop-In, Updated Rate)" sending={homeschoolDropInTuitionReminderUpdatedSending} sent={homeschoolDropInTuitionReminderUpdatedSent} error={homeschoolDropInTuitionReminderUpdatedError} onClick={handleSendHomeschoolDropInTuitionReminderUpdated} />
                <div className="flex items-center gap-3">
                  <a
                    href="https://sagefield.co/testimonial"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${btnGhostSm} w-full justify-start !bg-[var(--sf-butter)] text-left`}
                  >
                    ☕ Share Testimonial (Earn $15 Gift Card)
                  </a>
                </div>
              </>}
            </div>
          </SheetSection>
        )}

        <SheetSection title="Payment History">
          <PaymentHistory key={application.user_id} parentId={application.user_id} />
        </SheetSection>

        {application.g1_email && (
          <SheetSection title="Email History">
            <EmailThread key={emailThreadKey} emailAddress={application.g1_email} />
          </SheetSection>
        )}

        <div className="px-1 pt-1">
          <p className="text-xs font-bold text-[var(--sf-soft)]">
            Submitted on{' '}
            {application.created_at
              ? new Date(application.created_at).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '—'}
          </p>
        </div>
      </div>
    </AdminSheet>
  )
}
