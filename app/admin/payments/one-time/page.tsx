import { createAdminClient } from "@/app/lib/supabase-server";
import { EmptyState } from "@/app/parent/_garden/states";
import { AdminPage, AdminPageHeader } from "../../_garden/AdminPage";
import { OneTimePaymentsTable, type OneTimePaymentRow } from "./OneTimePaymentsTable";

export default async function OneTimePaymentsPage() {
  const client = createAdminClient();

  const { data: payments, error } = await client
    .schema("billing")
    .from("one_time_payments")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <AdminPage>
      <AdminPageHeader
        title="One-Time Payments"
        subtitle={
          <>
            All payments submitted through{" "}
            <span className="font-extrabold text-[var(--sf-sage-deep)]">/pay</span>
          </>
        }
      />

      {error && (
        <p role="alert" className="rounded-[18px] bg-[var(--sf-coral)]/15 px-4 py-3 text-sm font-bold text-[var(--sf-coral-deep)]">
          Failed to load payments: {error.message}
        </p>
      )}

      {!error && (!payments || payments.length === 0) && <EmptyState emoji="💸" title="No payments yet." />}

      {payments && payments.length > 0 && <OneTimePaymentsTable payments={payments as OneTimePaymentRow[]} />}
    </AdminPage>
  );
}
