"use server";
import { assertSuperAdmin } from "@/app/lib/assertSuperAdmin";

import {
  buildCommunityGardenDayThankYouExistingFamilyEmail,
  sendZohoEmail,
} from "../lib/zoho";

export async function sendCommunityGardenDayThankYouExistingFamilyEmail(opts: {
  parentName: string;
  email: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await assertSuperAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const firstName = opts.parentName.split(" ")[0] || opts.parentName;
  const { subject, content } =
    await buildCommunityGardenDayThankYouExistingFamilyEmail({ firstName });
  return sendZohoEmail({ toAddress: opts.email, subject, content });
}
