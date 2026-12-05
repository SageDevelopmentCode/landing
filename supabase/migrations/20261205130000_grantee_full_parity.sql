-- Linked accounts (active dashboard_access_grants grantees) act as full equals
-- of the main parent account. The mobile app queries Supabase directly with
-- effectiveParentId = the owner's id, so every owner-only check below also has
-- to accept an active grantee of that owner.
--
-- Also closes two holes in the same area:
--   * dashboard_access_grants had an "Admin full access" policy with
--     USING (true) and no role, so any signed-in user could read (and write)
--     every grant, including its invite token.
--   * update_student_profile_image silently did nothing when the caller was
--     not allowed to change the student, so the app reported success.
--
-- Function bodies are taken from the live database (pg_get_functiondef on
-- 2026-12-05), which is ahead of the repo for rpc_home_screen_data.


-- ─── 1. Helper: can the caller act as this parent? ──────────────────────────

CREATE OR REPLACE FUNCTION parent_app.can_act_as_parent(p_parent_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    p_parent_id IS NOT NULL
    AND auth.uid() IS NOT NULL
    AND (
      auth.uid() = p_parent_id
      OR EXISTS (
        SELECT 1
        FROM parent_app.dashboard_access_grants g
        WHERE g.owner_id = p_parent_id
          AND g.grantee_id = auth.uid()
          AND g.status = 'active'
      )
    );
$$;

REVOKE ALL ON FUNCTION parent_app.can_act_as_parent(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION parent_app.can_act_as_parent(uuid) TO authenticated, service_role;


-- ─── 2. Student profile RPCs ────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.update_student_profile_fields(p_student_id uuid, p_has_medical_conditions text DEFAULT NULL::text, p_medical_conditions_description text DEFAULT NULL::text, p_has_allergies text DEFAULT NULL::text, p_allergies_description text DEFAULT NULL::text, p_has_emergency_medications text DEFAULT NULL::text, p_emergency_medications_description text DEFAULT NULL::text, p_learning_style text DEFAULT NULL::text, p_strengths_interests text DEFAULT NULL::text, p_current_challenges text DEFAULT NULL::text, p_dysregulation_response text DEFAULT NULL::text, p_regulation_strategies text DEFAULT NULL::text, p_activities_to_avoid text DEFAULT NULL::text, p_needs_aide text DEFAULT NULL::text, p_needs_aide_description text DEFAULT NULL::text, p_history_flags text DEFAULT NULL::text, p_history_explanation text DEFAULT NULL::text, p_special_interests text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM admin.students
      WHERE id = p_student_id
        AND parent_app.can_act_as_parent(parent_id)
        AND is_deleted = false
    ) THEN
      RETURN json_build_object('error', 'not_authorized');
    END IF;

    UPDATE admin.students SET
      has_medical_conditions            = COALESCE(p_has_medical_conditions,            has_medical_conditions),
      medical_conditions_description    = COALESCE(p_medical_conditions_description,    medical_conditions_description),
      has_allergies                     = COALESCE(p_has_allergies,                     has_allergies),
      allergies_description             = COALESCE(p_allergies_description,             allergies_description),
      has_emergency_medications         = COALESCE(p_has_emergency_medications,         has_emergency_medications),
      emergency_medications_description = COALESCE(p_emergency_medications_description,
  emergency_medications_description),
      learning_style                    = COALESCE(p_learning_style,                    learning_style),
      special_interests                 = COALESCE(p_special_interests,                 special_interests),
      strengths_interests               = COALESCE(p_strengths_interests,               strengths_interests),
      current_challenges                = COALESCE(p_current_challenges,                current_challenges),
      dysregulation_response            = COALESCE(p_dysregulation_response,            dysregulation_response),
      regulation_strategies             = COALESCE(p_regulation_strategies,             regulation_strategies),
      activities_to_avoid               = COALESCE(p_activities_to_avoid,               activities_to_avoid),
      needs_aide                        = COALESCE(p_needs_aide,                        needs_aide),
      needs_aide_description            = COALESCE(p_needs_aide_description,            needs_aide_description),
      history_flags                     = COALESCE(p_history_flags,                     history_flags),
      history_explanation               = COALESCE(p_history_explanation,               history_explanation)
    WHERE id = p_student_id;

    RETURN json_build_object('success', true);
  END;
  $function$;

-- Same signature and return type as before (void), so existing app builds keep
-- working. It now raises when no row was updated, so callers see an error
-- instead of a silent no-op.
CREATE OR REPLACE FUNCTION public.update_student_profile_image(p_student_id uuid, p_image_url text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
  BEGIN
    UPDATE admin.students
    SET profile_image_url = p_image_url
    WHERE id = p_student_id
      AND parent_app.can_act_as_parent(parent_id);

    IF NOT FOUND THEN
      RAISE EXCEPTION 'update_student_profile_image: not authorized for this student'
        USING ERRCODE = '42501';
    END IF;
  END;
  $function$;


-- ─── 3. Grantee path on owner-only policies ─────────────────────────────────

ALTER POLICY "parent can insert own defaults"
  ON parent_app.student_default_preferences
  TO authenticated
  WITH CHECK (parent_app.can_act_as_parent(parent_id));

ALTER POLICY "parent can update own defaults"
  ON parent_app.student_default_preferences
  TO authenticated
  USING (parent_app.can_act_as_parent(parent_id))
  WITH CHECK (parent_app.can_act_as_parent(parent_id));

ALTER POLICY "Parents can view own pending payment requests"
  ON billing.pending_payment_requests
  TO authenticated
  USING (parent_app.can_act_as_parent(parent_id));


-- ─── 4. dashboard_access_grants: replace the open policy ────────────────────
-- Every web read and write of this table goes through the service-role client,
-- which bypasses RLS, so no client-side write policy is needed.

DROP POLICY IF EXISTS "Admin full access" ON parent_app.dashboard_access_grants;

-- "Grantee can view own grants" (grantee_id = auth.uid()) is kept as is.

CREATE POLICY "Owner can view own grants"
  ON parent_app.dashboard_access_grants
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

-- Mobile admin "view as parent" (lib/impersonate-parents.ts) lists active grants.
CREATE POLICY "super_admin_select_dashboard_access_grants"
  ON parent_app.dashboard_access_grants
  FOR SELECT TO authenticated
  USING (public.is_super_admin());

-- Mobile staff compose (lib/teacher-messaging.ts getHouseholdsForCompose) reads
-- active grants as a teacher to group linked accounts into households. Only
-- active grants: their invite tokens can no longer be redeemed, since accepting
-- an invite looks the token up with status = 'pending'.
CREATE POLICY "staff_select_active_dashboard_access_grants"
  ON parent_app.dashboard_access_grants
  FOR SELECT TO authenticated
  USING (status = 'active' AND public.is_staff());


-- ─── 5. rpc_home_screen_data: authorize with can_act_as_parent ──────────────
-- Same behaviour as the live guard: super admins (admin "view as parent") pass;
-- everyone else must be able to act as both p_parent_id and p_user_id. The
-- mobile app passes p_user_id = the signed-in user and p_parent_id = the
-- effective parent (the owner, for a grantee).

CREATE OR REPLACE FUNCTION public.rpc_home_screen_data(p_user_id uuid, p_parent_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'rpc_home_screen_data: not authenticated'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM admin.users u
    WHERE u.id = v_uid AND u.role = 'super_admin'
  ) AND NOT (
    parent_app.can_act_as_parent(p_parent_id)
    AND parent_app.can_act_as_parent(p_user_id)
  ) THEN
    RAISE EXCEPTION 'rpc_home_screen_data: not authorized for this family'
      USING ERRCODE = '42501';
  END IF;

  RETURN json_build_object(
    'profile', (
      SELECT json_build_object('full_name', full_name, 'profile_image_url', profile_image_url)
      FROM admin.users
      WHERE id = p_user_id
    ),
    'students', (
      SELECT COALESCE(json_agg(row_to_json(s)), '[]'::json)
      FROM (
        SELECT id, child_legal_name, child_grade, profile_image_url
        FROM admin.students
        WHERE parent_id = p_parent_id
          AND is_deleted = false
      ) s
    ),
    'events', (
      SELECT COALESCE(json_agg(row_to_json(e)), '[]'::json)
      FROM (
        SELECT id, title, event_date, is_all_day, start_time, end_time,
               color, category, description, location, attachment_links
        FROM calendar.events
        WHERE event_date >= current_date
          AND shared_with @> ARRAY['Parents']::text[]
        ORDER BY event_date ASC
        LIMIT 3
      ) e
    ),
    'pending_payments', (
      SELECT COALESCE(json_agg(row_to_json(p)), '[]'::json)
      FROM (
        SELECT id, label, amount_cents, program, student_id
        FROM billing.pending_payment_requests
        WHERE parent_id = p_parent_id
          AND status = 'pending'
        ORDER BY created_at DESC
        LIMIT 3
      ) p
    ),
    'onboarding', (
      SELECT row_to_json(o)
      FROM (
        SELECT completed
        FROM parent_app.onboarding_checklist
        WHERE parent_id = p_parent_id
        LIMIT 1
      ) o
    ),
    'dropoff', (
      SELECT row_to_json(d)
      FROM (
        SELECT slot
        FROM parent_app.dropoff_times
        WHERE parent_id = p_parent_id
        LIMIT 1
      ) d
    ),
    'applications', (
      SELECT COALESCE(json_agg(row_to_json(a)), '[]'::json)
      FROM (
        SELECT id, student_id, status, program, drop_in_program, child_legal_name
        FROM parent_app.applications
        WHERE user_id = p_parent_id
          AND approved = true
          AND program IN ('summer_26', 'both', 'homeschool_drop_in', 'school_year_26_27')
      ) a
    ),
    'transactions', (
      SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)
      FROM (
        SELECT student_id, payment_type, status, metadata
        FROM billing.stripe_transactions
        WHERE parent_id = p_parent_id
          AND is_deleted = false
          AND status = 'completed'
      ) t
    )
  );
END;
$function$;
