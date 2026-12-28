"use server"

import { buildEnrollmentChecklistDeadlineReminderEmail, sendZohoEmail } from "../lib/zoho"
import { applicationNeedsNewPolicies } from "../lib/enrollment-policies-required"

export async function sendEnrollmentChecklistDeadlineReminderEmail(opts: {
  applicationId: string
  g1FullName: string
  childLegalName: string
  email: string
}): Promise<{ success: boolean; error?: string }> {
  const { subject, content } = await buildEnrollmentChecklistDeadlineReminderEmail({
    g1FullName: opts.g1FullName,
    childLegalName: opts.childLegalName,
    newPolicies: await applicationNeedsNewPolicies(opts.applicationId),
  })
  return sendZohoEmail({ toAddress: opts.email, subject, content })
}
