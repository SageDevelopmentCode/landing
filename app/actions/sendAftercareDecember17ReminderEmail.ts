"use server"
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin"
import { buildAftercareTodayReminderEmail, sendZohoEmail } from "../lib/zoho"

/** Noon America/Chicago on Thursday, December 17, 2026. */
const AFTERCARE_DECEMBER_17_2026 = new Date("2026-12-17T12:00:00-06:00")

export async function sendAftercareDecember17ReminderEmail(opts: {
  g1FullName: string
  childLegalName: string
  email: string
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin()
  if (!auth.ok) return { success: false, error: auth.error }

  const { subject, content } = await buildAftercareTodayReminderEmail({
    g1FullName: opts.g1FullName,
    childLegalName: opts.childLegalName,
    serviceDate: AFTERCARE_DECEMBER_17_2026,
  })
  return sendZohoEmail({ toAddress: opts.email, subject, content })
}
