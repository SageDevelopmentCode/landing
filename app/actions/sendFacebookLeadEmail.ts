"use server";
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin";

import { buildFacebookLeadEmail, sendZohoEmail } from "../lib/zoho";

export async function sendFacebookLeadEmail(opts: {
  name: string;
  email: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const { subject, content } = await buildFacebookLeadEmail({ name: opts.name });
  return sendZohoEmail({ toAddress: opts.email, subject, content });
}
