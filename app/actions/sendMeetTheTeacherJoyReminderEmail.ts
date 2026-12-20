"use server";
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin";
import { buildMeetTheTeacherJoyReminderEmail, sendZohoEmail } from "../lib/zoho";

export async function sendMeetTheTeacherJoyReminderEmail(opts: {
  parentName: string;
  email: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const { subject, content } = await buildMeetTheTeacherJoyReminderEmail({ parentName: opts.parentName });
  return sendZohoEmail({ toAddress: opts.email, subject, content });
}
