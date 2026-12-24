"use server";

import { createAdminClient } from "@/app/lib/supabase-server";
import { getHouseholdMembers } from "@/app/lib/parent-access";
import { getOutreachEmailCatalogEntry } from "@/app/admin/constants/outreachEmails";
import {
  getOutreachEmailSender,
  type OutreachApplication,
} from "@/app/admin/constants/outreachEmailSenders";

const MAX_ERRORS = 10;

export type BulkOutreachSendResult = {
  sent: number;
  failed: number;
  skipped: number;
  errors: string[];
  failedIds: string[];
};

export async function sendBulkOutreachEmail(opts: {
  emailKey: string;
  applicationIds: string[];
}): Promise<BulkOutreachSendResult> {
  const catalogEntry = getOutreachEmailCatalogEntry(opts.emailKey);
  if (!catalogEntry) {
    return {
      sent: 0,
      failed: 0,
      skipped: 0,
      errors: [`Unknown outreach email: ${opts.emailKey}`],
      failedIds: [],
    };
  }

  const sender = getOutreachEmailSender(opts.emailKey);
  if (!sender) {
    return {
      sent: 0,
      failed: 0,
      skipped: 0,
      errors: [`No sender configured for: ${opts.emailKey}`],
      failedIds: [],
    };
  }

  if (opts.applicationIds.length === 0) {
    return { sent: 0, failed: 0, skipped: 0, errors: [], failedIds: [] };
  }

  const adminClient = createAdminClient();
  const { data: applications, error: fetchError } = await adminClient
    .schema("parent_app")
    .from("applications")
    .select(
      "id, user_id, g1_full_name, g1_email, child_legal_name, program, student_id, use_updated_tuition_pricing",
    )
    .in("id", opts.applicationIds);

  if (fetchError) {
    return {
      sent: 0,
      failed: opts.applicationIds.length,
      skipped: 0,
      errors: [fetchError.message],
      failedIds: [...opts.applicationIds],
    };
  }

  const appsById = new Map(
    (applications ?? []).map((app) => [app.id, app as OutreachApplication]),
  );

  // Accounts each family gave dashboard access to get their own copy.
  const households = await getHouseholdMembers(
    (applications ?? []).map((app) => app.user_id as string),
  );

  let sent = 0;
  let failed = 0;
  let skipped = 0;
  const errors: string[] = [];
  const failedIds: string[] = [];

  for (const applicationId of opts.applicationIds) {
    const app = appsById.get(applicationId);
    if (!app) {
      skipped++;
      if (errors.length < MAX_ERRORS) {
        errors.push(`${applicationId}: Application not found`);
      }
      continue;
    }

    if (!app.g1_email) {
      skipped++;
      if (errors.length < MAX_ERRORS) {
        const label = app.child_legal_name ?? applicationId;
        errors.push(`${label}: No parent email`);
      }
      continue;
    }

    try {
      const result = await sender(app);
      if (result.success) {
        sent++;
        const ownerEmail = app.g1_email.toLowerCase();
        for (const member of households.get(app.user_id) ?? []) {
          if (member.isOwner || !member.email) continue;
          if (member.email.toLowerCase() === ownerEmail) continue;
          const copy = await sender({
            ...app,
            g1_email: member.email,
            g1_full_name: member.fullName ?? app.g1_full_name,
          }).catch((err) => ({ success: false, error: String(err) }));
          if (!copy.success && errors.length < MAX_ERRORS) {
            errors.push(
              `${member.email} (linked account): ${copy.error ?? "Failed to send"}`,
            );
          }
        }
      } else {
        failed++;
        failedIds.push(applicationId);
        if (errors.length < MAX_ERRORS) {
          const label = app.child_legal_name ?? app.g1_email;
          errors.push(`${label}: ${result.error ?? "Failed to send"}`);
        }
      }
    } catch (err) {
      failed++;
      failedIds.push(applicationId);
      if (errors.length < MAX_ERRORS) {
        const label = app.child_legal_name ?? app.g1_email;
        errors.push(`${label}: ${String(err)}`);
      }
    }
  }

  return { sent, failed, skipped, errors, failedIds };
}
