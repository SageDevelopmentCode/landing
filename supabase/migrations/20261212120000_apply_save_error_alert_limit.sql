-- Caps browser save-error Discord alerts per signed-in account.
--
-- The apply report route used to send every valid report. One account could
-- fill the staff channel. claim_apply_save_error_alert claims a slot first:
-- the same step and message once per 15 minutes, and at most three alerts
-- per account in that window. The route sends Discord only when this returns
-- true. Rows store a hash of the message, not the error text.
--
-- Run manually in the Supabase SQL editor (production).

CREATE TABLE IF NOT EXISTS admin.apply_save_error_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  window_start timestamptz NOT NULL,
  step text NOT NULL,
  message_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, window_start, step, message_hash)
);

ALTER TABLE admin.apply_save_error_alerts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE admin.apply_save_error_alerts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE admin.apply_save_error_alerts TO service_role;

CREATE OR REPLACE FUNCTION public.claim_apply_save_error_alert(
  p_user_id uuid,
  p_step text,
  p_message_hash text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = admin, public
AS $$
DECLARE
  v_window timestamptz;
  v_count int;
BEGIN
  -- Serialize claims for this account so parallel requests cannot all pass.
  PERFORM pg_advisory_xact_lock(
    hashtext('apply_save_error_alerts'),
    hashtext(p_user_id::text)
  );

  DELETE FROM admin.apply_save_error_alerts
  WHERE user_id = p_user_id
    AND window_start < now() - interval '1 day';

  v_window := to_timestamp(floor(extract(epoch from now()) / 900) * 900);

  IF EXISTS (
    SELECT 1
    FROM admin.apply_save_error_alerts
    WHERE user_id = p_user_id
      AND window_start = v_window
      AND step = p_step
      AND message_hash = p_message_hash
  ) THEN
    RETURN false;
  END IF;

  SELECT count(*) INTO v_count
  FROM admin.apply_save_error_alerts
  WHERE user_id = p_user_id
    AND window_start = v_window;

  IF v_count >= 3 THEN
    RETURN false;
  END IF;

  INSERT INTO admin.apply_save_error_alerts (user_id, window_start, step, message_hash)
  VALUES (p_user_id, v_window, p_step, p_message_hash);

  RETURN true;
EXCEPTION
  WHEN unique_violation THEN
    RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_apply_save_error_alert(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_apply_save_error_alert(uuid, text, text) TO service_role;
