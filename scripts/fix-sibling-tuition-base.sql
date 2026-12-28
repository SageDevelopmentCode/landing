-- One-time correction: five school-year sibling payments saved only the first child's
-- tuition as the base (intended_amount_cents), so the second child's looked like a card fee.
-- Run once in the Supabase SQL editor. It is safe before or after the checkout fix is deployed;
-- if before, re-run just the check at the bottom once the fix is live.
--
-- Families were charged correctly. This changes only the saved base, adding $5,575.00 of
-- revenue: Sep +2,190, Oct +1,095, Nov +1,095, Dec +1,195.
-- If any check fails, or it was already run, it stops with an error and changes nothing.

begin;

do $$
declare
  changed int;
begin
  with expected (id, fee_cents) as (
    values
      ('6f6a7da7-d9d9-4a08-8e33-def8bd75da03'::uuid, 500),  -- Sep 9
      ('5dd9e4f2-01b2-4da1-b99b-867ca59ca0db'::uuid, 500),  -- Sep 25
      ('c3dcf99c-8901-4aeb-9956-9eb4391c0dce'::uuid, 500),  -- Oct 30
      ('c5953ade-a018-448f-be02-88a9866e1c7d'::uuid, 500),  -- Nov 30
      ('b37b1a48-592d-4ff8-8573-848d702b78bc'::uuid, 7169)  -- Dec 3
  )
  update billing.stripe_transactions t
  set intended_amount_cents = t.intended_amount_cents + (t.metadata->>'sibling_intended_cents')::int,
      updated_at = now()
  from expected e
  where t.id = e.id
    and t.intended_amount_cents = 119500
    and t.amount_cents - t.intended_amount_cents - (t.metadata->>'sibling_intended_cents')::int = e.fee_cents;

  get diagnostics changed = row_count;
  if changed <> 5 then
    raise exception 'Expected to change 5 payments but matched %. Nothing was changed.', changed;
  end if;
end $$;

commit;

-- Check: lists any school-year sibling payment still saved without the siblings' share.
-- No rows means everything is correct.
select t.id, t.created_at, t.payer_email, t.amount_cents, t.intended_amount_cents
from billing.stripe_transactions t
where t.payment_type = 'school_year_tuition'
  and t.is_deleted = false
  and coalesce(t.metadata->>'is_sibling_split', '') <> 'true'
  and coalesce(t.metadata->>'sibling_student_ids', '') <> ''
  and t.intended_amount_cents = (t.metadata->>'intended_amount_cents')::int
  and t.amount_cents - t.intended_amount_cents > greatest(500, t.intended_amount_cents * 0.05);

-- Undo, if ever needed:
-- update billing.stripe_transactions set intended_amount_cents = 119500, updated_at = now()
-- where id in (
--   '6f6a7da7-d9d9-4a08-8e33-def8bd75da03', '5dd9e4f2-01b2-4da1-b99b-867ca59ca0db',
--   'c3dcf99c-8901-4aeb-9956-9eb4391c0dce', 'c5953ade-a018-448f-be02-88a9866e1c7d',
--   'b37b1a48-592d-4ff8-8573-848d702b78bc'
-- );
