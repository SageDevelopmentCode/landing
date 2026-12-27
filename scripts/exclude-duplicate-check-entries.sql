-- One-time correction: seven manual "Check Payment" entries repeat a payment the family already
-- made through Stripe, so the Budget page counts $6,215.00 twice:
-- Aug 2,390, Oct 1,345, Nov 1,480, Dec 1,000.
-- Run once in the Supabase SQL editor, only if none of these was a real paper check.
--
-- The entries are excluded from revenue, not deleted, because they mark those months as paid.
-- If any check fails, or it was already run, it stops with an error and changes nothing.

begin;

do $$
declare
  changed int;
begin
  with expected (id, cents) as (
    values
      ('77ac1d33-6dea-4a81-b1c8-d043f9f00228'::uuid, 119500),  -- Steely Kubacak, Aug 10
      ('ef7f1c3c-5439-48b0-afd9-8b4535e87f57'::uuid, 119500),  -- Iluka Kubacak, Aug 10
      ('5c2024f3-16bc-43b7-aec5-2e1b6c351cca'::uuid, 109500),  -- Noah Mastrangelo, Oct 1
      ('3635f922-c235-4de6-abac-d69102fee09f'::uuid, 25000),   -- Hunter Elliott, Oct 25
      ('a2360976-5f85-42dc-a248-be5a03a06358'::uuid, 100000),  -- Hunter Elliott, Nov 1
      ('af9175dd-88e2-4401-9ed4-7d27fa749cad'::uuid, 48000),   -- Katherine Nieto, Nov 30
      ('96eb436a-862b-4dac-acee-318068788fd9'::uuid, 100000)   -- Hunter Elliott, Dec 2
  )
  update billing.stripe_transactions t
  set exclude_from_revenue = true,
      updated_at = now()
  from expected e
  where t.id = e.id
    and t.amount_cents = e.cents
    and t.stripe_session_id like 'check\_%'
    and t.exclude_from_revenue = false
    and t.is_deleted = false;

  get diagnostics changed = row_count;
  if changed <> 7 then
    raise exception 'Expected to change 7 entries but matched %. Nothing was changed.', changed;
  end if;
end $$;

commit;

-- Undo, if ever needed:
-- update billing.stripe_transactions set exclude_from_revenue = false, updated_at = now()
-- where id in (
--   '77ac1d33-6dea-4a81-b1c8-d043f9f00228', 'ef7f1c3c-5439-48b0-afd9-8b4535e87f57',
--   '5c2024f3-16bc-43b7-aec5-2e1b6c351cca', '3635f922-c235-4de6-abac-d69102fee09f',
--   'a2360976-5f85-42dc-a248-be5a03a06358', 'af9175dd-88e2-4401-9ed4-7d27fa749cad',
--   '96eb436a-862b-4dac-acee-318068788fd9'
-- );
