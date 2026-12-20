"use server"
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin"

import { buildOpenHouseEnrollmentEmail, sendZohoEmail } from "../lib/zoho"

export async function sendOpenHouseEnrollmentEmail(opts: {
  g1FullName: string
  childLegalName: string
  program: string | null
  email: string
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin()
  if (!auth.ok) return { success: false, error: auth.error }

  const { subject, content } = await buildOpenHouseEnrollmentEmail({
    g1FullName: opts.g1FullName,
    childLegalName: opts.childLegalName,
    program: opts.program,
  })
  return sendZohoEmail({ toAddress: opts.email, subject, content })
}
