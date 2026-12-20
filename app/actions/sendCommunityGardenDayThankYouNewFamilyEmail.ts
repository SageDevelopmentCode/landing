"use server";
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin";

import {
  buildCommunityGardenDayThankYouNewFamilyEmail,
  sendZohoEmail,
} from "../lib/zoho";

export async function sendCommunityGardenDayThankYouNewFamilyEmail(opts: {
  parentName: string;
  email: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const firstName = opts.parentName.split(" ")[0] || opts.parentName;
  const { subject, content } =
    await buildCommunityGardenDayThankYouNewFamilyEmail({ firstName });
  return sendZohoEmail({ toAddress: opts.email, subject, content });
}
