"use server";
import {
  buildSchoolYearTuitionDueDateTodayReminderEmail,
  sendZohoEmail,
} from "@/app/lib/zoho";

export async function sendSchoolYearTuitionDueDateTodayReminderEmail(opts: {
  g1FullName?: string;
  childLegalName?: string;
  email: string;
  useUpdatedTuitionPricing?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  const { subject, content } =
    await buildSchoolYearTuitionDueDateTodayReminderEmail(opts);
  return sendZohoEmail({ toAddress: opts.email, subject, content });
}
