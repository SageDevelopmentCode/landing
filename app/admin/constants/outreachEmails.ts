export type OutreachEmailCategory =
  | "enrollment"
  | "summer"
  | "newsletters"
  | "schoolYear"
  | "other";

export type OutreachEmailCatalogEntry = {
  id: string;
  label: string;
  category: OutreachEmailCategory;
};

export const OUTREACH_CATEGORY_LABELS: Record<OutreachEmailCategory, string> = {
  enrollment: "Enrollment",
  summer: "Summer",
  newsletters: "Newsletters",
  schoolYear: "School Year",
  other: "Other",
};

export const OUTREACH_EMAIL_CATALOG: OutreachEmailCatalogEntry[] = [
  // Enrollment
  { id: "reg-fee-confirmation", label: "Send Reg Fee Confirmation", category: "enrollment" },
  { id: "enrollment-reminder", label: "Send Enrollment Reminder", category: "enrollment" },
  { id: "enrollment-reminder-2", label: "Send Enrollment Reminder 2", category: "enrollment" },
  { id: "enrollment-reminder-3", label: "Send Enrollment Reminder 3", category: "enrollment" },
  {
    id: "enrollment-checklist-reminder",
    label: "Send Enrollment Checklist Reminder (Aug 17)",
    category: "enrollment",
  },
  { id: "enrollment-confirmation", label: "Send Enrollment Confirmation", category: "enrollment" },
  { id: "info-session-invite", label: "Send Info Session Invite", category: "enrollment" },
  { id: "open-house-follow-up", label: "Send Open House Follow-Up", category: "enrollment" },
  {
    id: "drop-in-payment-confirmation",
    label: "Send Drop-In Payment Confirmation",
    category: "enrollment",
  },
  {
    id: "drop-in-clarification",
    label: "Send Drop-In Clarification (Founding Rate)",
    category: "enrollment",
  },
  {
    id: "drop-in-clarification-updated",
    label: "Send Drop-In Clarification (Updated Rate)",
    category: "enrollment",
  },
  // Summer
  {
    id: "school-year-commitment",
    label: "Send School Year Commitment Request",
    category: "summer",
  },
  { id: "summer-week-selection", label: "Send Summer Week Selection", category: "summer" },
  { id: "summer-week-selection-2", label: "Send Summer Week Selection 2", category: "summer" },
  { id: "summer-welcome", label: "Send Summer Welcome", category: "summer" },
  {
    id: "summer-tuition-confirmation",
    label: "Send Summer Tuition Confirmation",
    category: "summer",
  },
  {
    id: "summer-tuition-due-reminder",
    label: "Send Summer Tuition Due Date Reminder",
    category: "summer",
  },
  {
    id: "summer-tuition-due-today",
    label: "Send Tuition Due Today Reminder",
    category: "summer",
  },
  { id: "summer-starting-soon", label: "Send Summer Starting Soon", category: "summer" },
  { id: "summer-first-day", label: "Send Summer First Day", category: "summer" },
  // Newsletters
  { id: "summer-week-one-newsletter", label: "Send Week One Newsletter", category: "newsletters" },
  { id: "summer-week-two-newsletter", label: "Send Week Two Newsletter", category: "newsletters" },
  {
    id: "summer-week-three-newsletter",
    label: "Send Week Three Newsletter",
    category: "newsletters",
  },
  { id: "summer-week-four-newsletter", label: "Send Week Four Newsletter", category: "newsletters" },
  { id: "summer-week-five-newsletter", label: "Send Week Five Newsletter", category: "newsletters" },
  { id: "summer-week-six-newsletter", label: "Send Week Six Newsletter", category: "newsletters" },
  {
    id: "summer-week-seven-newsletter",
    label: "Send Week Seven Newsletter",
    category: "newsletters",
  },
  {
    id: "summer-week-eight-newsletter",
    label: "Send Week Eight Newsletter",
    category: "newsletters",
  },
  {
    id: "summer-week-eleven-newsletter",
    label: "Send Week Eleven Newsletter",
    category: "newsletters",
  },
  {
    id: "summer-week-twelve-newsletter",
    label: "Send Week Twelve Newsletter",
    category: "newsletters",
  },
  // School Year
  {
    id: "aftercare-today-reminder",
    label: "Send Aftercare for Today ($35)",
    category: "schoolYear",
  },
  {
    id: "aftercare-december-17-reminder",
    label: "Send Aftercare for Thursday, December 17 ($35)",
    category: "schoolYear",
  },
  {
    id: "school-year-week-one-newsletter",
    label: "Send School Year Week One Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-two-newsletter",
    label: "Send School Year Week Two Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-three-newsletter",
    label: "Send School Year Week Three Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-four-newsletter",
    label: "Send School Year Week Four Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-five-newsletter",
    label: "Send School Year Week Five Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-six-newsletter",
    label: "Send School Year Week Six Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-seven-newsletter",
    label: "Send School Year Week Seven Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-eight-newsletter",
    label: "Send School Year Week Eight Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-nine-newsletter",
    label: "Send School Year Week Nine Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-ten-newsletter",
    label: "Send School Year Week Ten Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-eleven-newsletter",
    label: "Send School Year Week Eleven Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-twelve-newsletter",
    label: "Send School Year Week Twelve Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-thirteen-newsletter",
    label: "Send School Year Week Thirteen Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-fifteen-newsletter",
    label: "Send School Year Week Fifteen Newsletter",
    category: "schoolYear",
  },
  {
    id: "school-year-week-sixteen-newsletter",
    label: "Send School Year Week Sixteen Newsletter",
    category: "schoolYear",
  },
  {
    id: "september-tuition-reminder-school-year",
    label: "Send September Tuition Reminder (School Year)",
    category: "schoolYear",
  },
  {
    id: "september-tuition-reminder-drop-in",
    label: "Send September Tuition Reminder (Homeschool Drop-In, Founding Rate)",
    category: "schoolYear",
  },
  {
    id: "september-tuition-reminder-drop-in-updated",
    label: "Send September Tuition Reminder (Homeschool Drop-In, Updated Rate)",
    category: "schoolYear",
  },
  {
    id: "october-tuition-reminder-school-year",
    label: "Send October Tuition Reminder (School Year)",
    category: "schoolYear",
  },
  {
    id: "october-tuition-reminder-drop-in",
    label: "Send October Tuition Reminder (Homeschool Drop-In, Founding Rate)",
    category: "schoolYear",
  },
  {
    id: "october-tuition-reminder-drop-in-updated",
    label: "Send October Tuition Reminder (Homeschool Drop-In, Updated Rate)",
    category: "schoolYear",
  },
  {
    id: "october-tuition-reminder-general",
    label: "Send October Tuition Reminder (General — Custom Pricing)",
    category: "schoolYear",
  },
  {
    id: "october-tuition-reminder-due-soon-school-year",
    label: "Send October Tuition Reminder — Due Thursday (School Year)",
    category: "schoolYear",
  },
  {
    id: "october-tuition-reminder-due-soon-drop-in",
    label: "Send October Tuition Reminder — Due Thursday (Homeschool Drop-In, Founding Rate)",
    category: "schoolYear",
  },
  {
    id: "october-tuition-reminder-due-soon-drop-in-updated",
    label: "Send October Tuition Reminder — Due Thursday (Homeschool Drop-In, Updated Rate)",
    category: "schoolYear",
  },
  {
    id: "october-tuition-reminder-due-soon-general",
    label: "Send October Tuition Reminder — Due Thursday (General — Custom Pricing)",
    category: "schoolYear",
  },
  {
    id: "october-tuition-reminder-due-tomorrow-general",
    label: "Send October Tuition Reminder — Due Tonight at Midnight (General — Custom Pricing)",
    category: "schoolYear",
  },
  {
    id: "november-tuition-reminder-general",
    label: "Send November Tuition Reminder — Due Sunday in 1 Day (General — Custom Pricing)",
    category: "schoolYear",
  },
  {
    id: "november-tuition-reminder-due-tonight-general",
    label: "Send November Tuition Reminder — Due Tonight at Midnight (General — Custom Pricing)",
    category: "schoolYear",
  },
  {
    id: "december-tuition-reminder-general",
    label: "Send December Tuition Reminder — Due This Tuesday (General — Custom Pricing)",
    category: "schoolYear",
  },
  {
    id: "december-tuition-reminder-due-in-2-days-general",
    label: "Send December Tuition Reminder — Due Tuesday in 2 Days (General — Custom Pricing)",
    category: "schoolYear",
  },
  {
    id: "december-tuition-reminder-due-tomorrow-general",
    label: "Send December Tuition Reminder — Due Tomorrow, Tuesday December 1 (General — Custom Pricing)",
    category: "schoolYear",
  },
  {
    id: "december-tuition-reminder-due-tonight-general",
    label: "Send December Tuition Reminder — Due Tonight at Midnight, Tuesday December 1 (General — Custom Pricing)",
    category: "schoolYear",
  },
  {
    id: "december-tuition-reminder-overdue-general",
    label: "Send December Tuition Reminder — Overdue, Due Tuesday December 1 — Late Fee Tomorrow, December 4 (General — Custom Pricing)",
    category: "schoolYear",
  },
  { id: "labor-day-reminder", label: "Send Labor Day Reminder", category: "schoolYear" },
  // Other
  { id: "free-friday-announcement", label: "Send Free Friday Announcement", category: "other" },
  { id: "fun-friday-confirmation", label: "Send Fun Friday Confirmation", category: "other" },
  { id: "google-review-incentive", label: "Send Google Review Incentive", category: "other" },
  { id: "meet-miss-joy-invite", label: "Send Meet Miss Joy Invite", category: "other" },
  { id: "meet-miss-joy-reminder", label: "Send Meet Miss Joy Reminder", category: "other" },
  {
    id: "activity-preference-reminder",
    label: "Send Activity Preference Reminder",
    category: "other",
  },
  {
    id: "community-channel-unread-digest",
    label: "Send Community Unread Digest (live)",
    category: "other",
  },
  { id: "ptc-reschedule", label: "Send PTC Reschedule Email", category: "other" },
  {
    id: "community-garden-day-invite",
    label: "Send Community Garden Day Invite",
    category: "other",
  },
  {
    id: "school-year-tuition-info",
    label: "Send School Year Tuition Info (Founding Rate)",
    category: "other",
  },
  {
    id: "school-year-tuition-info-updated",
    label: "Send School Year Tuition Info (Updated Rate)",
    category: "other",
  },
  {
    id: "tuition-clarification-2nd-4th",
    label: "Send Tuition Clarification (2nd–4th Grade, Founding Rate)",
    category: "other",
  },
  {
    id: "tuition-clarification-2nd-4th-updated",
    label: "Send Tuition Clarification (2nd–4th Grade, Updated Rate)",
    category: "other",
  },
  {
    id: "august-tuition-reminder-school-year",
    label: "Send August Tuition Reminder (School Year)",
    category: "other",
  },
  {
    id: "august-tuition-due-tonight-school-year",
    label: "Send August Tuition Due Tonight Reminder (School Year)",
    category: "other",
  },
  {
    id: "august-tuition-reminder-drop-in",
    label: "Send August Tuition Reminder (Homeschool Drop-In, Founding Rate)",
    category: "other",
  },
  {
    id: "august-tuition-reminder-drop-in-updated",
    label: "Send August Tuition Reminder (Homeschool Drop-In, Updated Rate)",
    category: "other",
  },
];

export function getOutreachEmailCatalogEntry(
  emailKey: string,
): OutreachEmailCatalogEntry | undefined {
  return OUTREACH_EMAIL_CATALOG.find((entry) => entry.id === emailKey);
}
