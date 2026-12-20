"use server"
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin"
import { buildTourThankYouEmail, sendZohoEmail } from "../lib/zoho"

export async function sendTourThankYouEmail(opts: {
  firstName: string
  email: string
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin()
  if (!auth.ok) return { success: false, error: auth.error }

  const { subject, content } = await buildTourThankYouEmail({
    firstName: opts.firstName,
  })
  return sendZohoEmail({ toAddress: opts.email, subject, content })
}
