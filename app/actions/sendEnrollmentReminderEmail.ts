"use server"

import { buildEnrollmentReminderEmail, sendZohoEmail } from "../lib/zoho"
import { applicationNeedsNewPolicies } from "../lib/enrollment-policies-required"

export async function sendEnrollmentReminderEmail(opts: {
  applicationId: string
  g1FullName: string
  childLegalName: string
  program: string | null
  email: string
}): Promise<{ success: boolean; error?: string }> {
  const { subject, content } = await buildEnrollmentReminderEmail({
    g1FullName: opts.g1FullName,
    childLegalName: opts.childLegalName,
    program: opts.program,
    newPolicies: await applicationNeedsNewPolicies(opts.applicationId),
  })
  return sendZohoEmail({ toAddress: opts.email, subject, content })
}
