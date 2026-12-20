"use server"
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin"
import { buildShadowDayThankYouEmail, sendZohoEmail } from "../lib/zoho"

export async function sendShadowDayThankYouEmail(opts: {
  firstName: string
  childName: string
  email: string
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin()
  if (!auth.ok) return { success: false, error: auth.error }

  const { subject, content } = await buildShadowDayThankYouEmail({
    firstName: opts.firstName,
    childName: opts.childName,
  })
  return sendZohoEmail({ toAddress: opts.email, subject, content })
}
