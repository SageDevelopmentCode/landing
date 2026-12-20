"use server";
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin";
import { buildHomeschoolDropInClarificationEmail, sendZohoEmail } from "@/app/lib/zoho";

export async function sendHomeschoolDropInClarificationEmail(opts: {
  g1FullName?: string;
  childLegalName?: string;
  email: string;
  useUpdatedHomeschoolPricing?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const { subject, content } = await buildHomeschoolDropInClarificationEmail(opts);
  return sendZohoEmail({ toAddress: opts.email, subject, content });
}
