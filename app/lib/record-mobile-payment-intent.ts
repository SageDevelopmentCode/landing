import { createAdminClient } from "@/app/lib/supabase-server";
import { maybeSendMobilePaymentNotifications } from "@/app/lib/mobile-payment-notifications";
import { buildMobilePaymentSplitRows } from "@/app/lib/mobile-payment-split-rows";
import { createErrorEmbed, sendDiscordNotification } from "@/app/lib/discord";
import type Stripe from "stripe";

export async function recordMobilePaymentIntent(
  intent: Stripe.PaymentIntent,
  supabase: ReturnType<typeof createAdminClient>,
  options: { skipNotifications?: boolean } = {},
) {
  const metadata = intent.metadata ?? {};
  const parentId = metadata.parent_id ?? null;
  const payerEmail = metadata.parent_email ?? intent.receipt_email ?? null;

  // Backfill stripe_customer_id if missing
  if (parentId && intent.customer) {
    await supabase
      .schema("admin")
      .from("users")
      .update({ stripe_customer_id: String(intent.customer) })
      .eq("id", parentId)
      .is("stripe_customer_id", null);
  }

  // Write to billing.stripe_transactions
  // stripe_session_id reuses the PaymentIntent ID (satisfies NOT NULL UNIQUE constraint)
  const { error: billingError } = await supabase
    .schema("billing")
    .from("stripe_transactions")
    .upsert(
      {
        stripe_session_id: intent.id,
        stripe_payment_intent_id: intent.id,
        payment_type: metadata.payment_type ?? "unknown",
        amount_cents: intent.amount,
        intended_amount_cents: metadata.intended_amount_cents
          ? parseInt(metadata.intended_amount_cents)
          : null,
        currency: intent.currency,
        cover_fees: metadata.cover_fees === "true",
        payer_name: null,
        payer_email: payerEmail,
        description: metadata.description ?? null,
        student_id: metadata.student_id ?? null,
        application_id: metadata.application_id ?? null,
        parent_id: parentId,
        metadata: intent.metadata,
        status: "completed",
        is_deleted: false,
      },
      { onConflict: "stripe_session_id" },
    );

  if (billingError) {
    console.error("Failed to record mobile billing transaction:", billingError);
  }

  // Sibling and bundle rows — same set the web Checkout webhook writes, so every
  // child covered by this payment gets its own row (and its "Paid for" month).
  const splitRows = buildMobilePaymentSplitRows(intent);
  for (const row of splitRows) {
    const { error: splitError } = await supabase
      .schema("billing")
      .from("stripe_transactions")
      .upsert(row, { onConflict: "stripe_session_id" });

    if (splitError) {
      console.error(
        `Failed to record mobile split row ${row.stripe_session_id}:`,
        splitError,
      );
      sendDiscordNotification(
        createErrorEmbed({
          context: "Mobile payment split row not recorded",
          error: splitError.message,
          details: {
            paymentIntentId: intent.id,
            splitRow: row.stripe_session_id,
            paymentType: row.payment_type,
            studentId: row.student_id ?? "none",
            parentEmail: payerEmail ?? "N/A",
          },
        }),
      ).catch(() => {});
    }
  }

  await maybeSendMobilePaymentNotifications(intent, supabase, options);
}
