-- ============================================
-- Contractor agreements — terms revision
-- ============================================
-- Admins can still edit terms while an agreement is sent/viewed. The signing
-- page sends the revision it showed the teacher, and the final signing UPDATE
-- requires it to match, so signatures always attach to the terms the teacher
-- read. The revision bumps only when a terms column actually changes.

ALTER TABLE teachers.contractor_agreements
  ADD COLUMN IF NOT EXISTS terms_revision INTEGER NOT NULL DEFAULT 1;

CREATE OR REPLACE FUNCTION teachers.bump_contractor_agreement_terms_revision()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- The revision is owned by this trigger; ignore direct writes.
  NEW.terms_revision := OLD.terms_revision;

  IF (
    NEW.template_version, NEW.contractor_name, NEW.contractor_email, NEW.role, NEW.role_other,
    NEW.effective_date, NEW.start_date, NEW.end_date_text, NEW.rate_amount, NEW.rate_unit,
    NEW.invoice_due_text, NEW.invoice_period, NEW.payment_days, NEW.absence_notice_hours,
    NEW.time_off_notice_days, NEW.termination_notice_days, NEW.second_contact, NEW.exhibit_a
  ) IS DISTINCT FROM (
    OLD.template_version, OLD.contractor_name, OLD.contractor_email, OLD.role, OLD.role_other,
    OLD.effective_date, OLD.start_date, OLD.end_date_text, OLD.rate_amount, OLD.rate_unit,
    OLD.invoice_due_text, OLD.invoice_period, OLD.payment_days, OLD.absence_notice_hours,
    OLD.time_off_notice_days, OLD.termination_notice_days, OLD.second_contact, OLD.exhibit_a
  ) THEN
    NEW.terms_revision := OLD.terms_revision + 1;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bump_contractor_agreement_terms_revision ON teachers.contractor_agreements;
CREATE TRIGGER bump_contractor_agreement_terms_revision
  BEFORE UPDATE ON teachers.contractor_agreements
  FOR EACH ROW EXECUTE FUNCTION teachers.bump_contractor_agreement_terms_revision();
