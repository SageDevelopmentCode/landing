"use server";
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin";

import { buildOpenHouseTwoDayReminderEmail, sendZohoEmail } from "../lib/zoho";

export async function sendOpenHouseTwoDayReminderEmail(opts: {
  name: string;
  email: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const { subject, content } = await buildOpenHouseTwoDayReminderEmail({ name: opts.name });
  return sendZohoEmail({ toAddress: opts.email, subject, content });
}
