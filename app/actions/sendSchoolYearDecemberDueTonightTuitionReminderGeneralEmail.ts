"use server";
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin";
import {
  buildSchoolYearDecemberDueTonightTuitionReminderGeneralEmail,
  sendZohoEmail,
} from "@/app/lib/zoho";

export async function sendSchoolYearDecemberDueTonightTuitionReminderGeneralEmail(opts: {
  g1FullName?: string;
  childLegalName?: string;
  email: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const { subject, content } =
    await buildSchoolYearDecemberDueTonightTuitionReminderGeneralEmail(opts);
  return sendZohoEmail({ toAddress: opts.email, subject, content });
}
