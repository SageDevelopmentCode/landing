"use server"
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin"

import { buildRegistrationFeeConfirmationEmail, sendZohoEmail } from "../lib/zoho"

export async function sendRegistrationFeeConfirmationEmail(opts: {
  g1FullName: string
  childLegalName: string
  program: string | null
  amountDollars: string
  email: string
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin()
  if (!auth.ok) return { success: false, error: auth.error }

  const { subject, content } = await buildRegistrationFeeConfirmationEmail({
    g1FullName: opts.g1FullName,
    childLegalName: opts.childLegalName,
    program: opts.program ?? '',
    amountDollars: opts.amountDollars,
  })
  return sendZohoEmail({ toAddress: opts.email, subject, content })
}
