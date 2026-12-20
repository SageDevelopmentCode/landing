"use server";
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin";

import { buildParkingEmail, sendZohoEmail } from "../lib/zoho";

export async function sendParkingEmail(opts: {
  name: string;
  email: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const { subject, content } = await buildParkingEmail({ name: opts.name });
  return sendZohoEmail({ toAddress: opts.email, subject, content });
}
