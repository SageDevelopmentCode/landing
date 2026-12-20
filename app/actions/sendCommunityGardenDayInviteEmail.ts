"use server";
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin";
import { buildCommunityGardenDayInviteEmail, sendZohoEmail } from "../lib/zoho";

export async function sendCommunityGardenDayInviteEmail(opts: {
  g1FullName: string;
  email: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const { subject, content } = await buildCommunityGardenDayInviteEmail({
    g1FullName: opts.g1FullName,
  });
  return sendZohoEmail({ toAddress: opts.email, subject, content });
}
