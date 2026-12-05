import { createAdminClient } from "@/app/lib/supabase-server";
import { getHouseholdMembers } from "@/app/lib/parent-access";
import { sendZohoEmail } from "@/app/lib/zoho";

type StripeMetadataLike = Record<string, string | undefined> | null | undefined;

/**
 * Works out which parent account a Stripe checkout or payment belongs to:
 * `metadata.parent_id` when present, else the owner of
 * `metadata.application_id` / the first of `metadata.application_ids`.
 */
export async function resolveOwnerIdFromStripeMetadata(
  metadata: StripeMetadataLike,
): Promise<string | null> {
  const parentId = metadata?.parent_id?.trim();
  if (parentId) return parentId;

  const applicationId =
    metadata?.application_id?.trim() ||
    metadata?.application_ids?.split(",")[0]?.trim();
  if (!applicationId) return null;

  const { data } = await createAdminClient()
    .schema("parent_app")
    .from("applications")
    .select("user_id")
    .eq("id", applicationId)
    .maybeSingle();
  return (data?.user_id as string | undefined) ?? null;
}

/**
 * Sends a copy of a family email that already went to `primaryEmail` to the
 * rest of the household: the owner account plus every account the owner gave
 * active dashboard access to, skipping any address that matches the primary.
 * (The primary can be a linked account, e.g. when they paid with their own
 * email, in which case the owner gets the copy.) Best effort: failures are
 * logged, never thrown. Each copy gets its own `email_logs.sends` row.
 */
export async function copyEmailToHousehold(opts: {
  ownerId: string | null | undefined;
  primaryEmail: string | null | undefined;
  subject: string;
  content: string;
  template?: string | null;
  applicationId?: string | null;
}): Promise<{ sentTo: string[]; failed: string[] }> {
  const sentTo: string[] = [];
  const failed: string[] = [];
  if (!opts.ownerId) return { sentTo, failed };

  try {
    const members =
      (await getHouseholdMembers([opts.ownerId])).get(opts.ownerId) ?? [];
    const primary = opts.primaryEmail?.trim().toLowerCase();
    const db = createAdminClient();

    for (const member of members) {
      if (!member.email) continue;
      if (member.email.toLowerCase() === primary) continue;

      const result = await sendZohoEmail({
        toAddress: member.email,
        subject: opts.subject,
        content: opts.content,
      });
      (result.success ? sentTo : failed).push(member.email);

      await db
        .schema("email_logs")
        .from("sends")
        .insert({
          to_address: member.email,
          subject: opts.subject,
          template: opts.template ?? null,
          application_id: opts.applicationId ?? null,
          status: result.success ? "success" : "error",
          error_message: result.success
            ? null
            : `household copy: ${result.error ?? "unknown"}`.slice(0, 500),
        })
        .then(undefined, () => {});
    }
  } catch (err) {
    console.error("[copyEmailToHousehold] failed", err);
  }

  return { sentTo, failed };
}
