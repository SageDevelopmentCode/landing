-- Lock down SECURITY DEFINER RPCs that anon (and any signed-in user) could call
-- through /rest/v1/rpc/... and that returned or changed other people's data.
--
-- Rules applied:
--   * Functions only the web server calls (service-role admin client) lose
--     EXECUTE for PUBLIC, anon and authenticated.
--   * Functions the Expo app calls with the user's session lose EXECUTE for
--     PUBLIC and anon, and check auth.uid() instead of trusting a
--     caller-supplied user id.
--   * Service-role and direct database callers (no JWT user) keep working:
--     see private.is_trusted_server_caller().
--
-- Not touched: public.rpc_home_screen_data already denies anon and checks
-- auth.uid() through parent_app.can_act_as_parent.
--
-- NOTE for later migrations: public.get_conversation_list and
-- public.find_or_create_household_teacher_conversation are now thin checked
-- wrappers; their real bodies live in private.*_impl. Change the _impl
-- function, not the wrapper, or the auth check is lost.

-- ---------------------------------------------------------------------------
-- Helpers (schema "private" is not exposed through the API and anon /
-- authenticated have no USAGE on it).
-- ---------------------------------------------------------------------------

-- True for callers that are not an end user: the service-role key (no "sub"
-- claim, role "service_role") or a direct database connection (no JWT claims
-- at all, e.g. pg_cron or the SQL editor). False for anon and authenticated.
CREATE OR REPLACE FUNCTION private.is_trusted_server_caller()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT auth.uid() IS NULL
     AND COALESCE(
           NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
           'service_role'
         ) = 'service_role';
$$;

-- Raises 42501 unless the caller may read data as p_user_id: the user
-- themself, an active dashboard grantee of that parent, a super admin
-- (mobile "view as parent"), or a trusted server caller.
CREATE OR REPLACE FUNCTION private.assert_may_act_for(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF private.is_trusted_server_caller() THEN
    RETURN;
  END IF;

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
  END IF;

  IF p_user_id = auth.uid()
     OR parent_app.can_act_as_parent(p_user_id)
     OR EXISTS (
       SELECT 1 FROM admin.users u
       WHERE u.id = auth.uid()
         AND u.role = 'super_admin'
         AND u.is_deleted = false
     )
  THEN
    RETURN;
  END IF;

  RAISE EXCEPTION 'not authorized for this user' USING ERRCODE = '42501';
END;
$$;

-- True when the signed-in caller is staff (teacher, teacher aide, super admin).
CREATE OR REPLACE FUNCTION private.caller_is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM admin.users u
    WHERE u.id = auth.uid()
      AND u.role IN ('teacher', 'teacher_aide', 'super_admin')
      AND u.is_deleted = false
  );
$$;

REVOKE ALL ON FUNCTION private.is_trusted_server_caller() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.assert_may_act_for(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.caller_is_staff() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. Server-only RPCs: only the service role (web admin client, cron) calls
--    these. Nobody else needs them.
-- ---------------------------------------------------------------------------

-- Admin dashboard: revenue, expenses, upcoming tour bookings (names), and the
-- name + email + role of every user with the mobile app.
REVOKE EXECUTE ON FUNCTION public.get_dashboard_snapshot() FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.get_dashboard_snapshot() TO service_role;

-- Full name of any user id. No callers in app/ or apps/mobile.
REVOKE EXECUTE ON FUNCTION public.get_user_names(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.get_user_names(uuid[]) TO service_role;

-- Anyone's DM inbox (names, last message text, unread counts). Web only.
REVOKE EXECUTE ON FUNCTION public.get_conversations_with_meta(uuid) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.get_conversations_with_meta(uuid) TO service_role;

-- Last message text of every community channel plus anyone's membership and
-- unread counts. Web and the unread-digest job only.
REVOKE EXECUTE ON FUNCTION public.get_channels_with_meta(uuid) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.get_channels_with_meta(uuid) TO service_role;

-- When the unread-digest email last went to each user. Digest job only.
REVOKE EXECUTE ON FUNCTION public.get_last_community_channel_digest_sent(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.get_last_community_channel_digest_sent(uuid[]) TO service_role;

-- ---------------------------------------------------------------------------
-- 2. get_channel_members: the mobile app calls it for every channel (member
--    counts, member list). Signed-in only; anon loses it.
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.get_channel_members(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_channel_members(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. get_conversation_list(p_user_id): mobile inbox. Keep the body as it is
--    (moved to private.get_conversation_list_impl) and put a checked wrapper
--    in its place.
-- ---------------------------------------------------------------------------
ALTER FUNCTION public.get_conversation_list(uuid) SET SCHEMA private;
ALTER FUNCTION private.get_conversation_list(uuid) RENAME TO get_conversation_list_impl;
REVOKE ALL ON FUNCTION private.get_conversation_list_impl(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.get_conversation_list(p_user_id uuid)
RETURNS TABLE (
  id uuid,
  other_user_id uuid,
  other_user_name text,
  other_user_profile_image text,
  last_message_preview text,
  last_message_at timestamptz,
  unread_count bigint,
  is_group boolean,
  display_name text,
  student_id uuid,
  teacher_id uuid,
  participant_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.assert_may_act_for(p_user_id);
  RETURN QUERY SELECT * FROM private.get_conversation_list_impl(p_user_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_conversation_list(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_conversation_list(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. find_or_create_household_teacher_conversation: it authorised the
--    caller-supplied p_caller_id, so anyone could pass a teacher's id and add
--    p_teacher_id (which could be their own id) to any family's thread.
--    Signed-in callers are now always checked as auth.uid(); p_caller_id is
--    honoured only for trusted server callers (the web action passes the
--    session user's id through the admin client). p_teacher_id must be staff.
-- ---------------------------------------------------------------------------
ALTER FUNCTION public.find_or_create_household_teacher_conversation(uuid, uuid, uuid) SET SCHEMA private;
ALTER FUNCTION private.find_or_create_household_teacher_conversation(uuid, uuid, uuid)
  RENAME TO find_or_create_household_teacher_conversation_impl;
REVOKE ALL ON FUNCTION private.find_or_create_household_teacher_conversation_impl(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.find_or_create_household_teacher_conversation(
  p_student_id uuid,
  p_teacher_id uuid,
  p_caller_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller uuid;
BEGIN
  IF private.is_trusted_server_caller() THEN
    v_caller := p_caller_id;
  ELSE
    v_caller := auth.uid();
    IF v_caller IS NULL THEN
      RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM admin.users u
    WHERE u.id = p_teacher_id
      AND u.role IN ('teacher', 'teacher_aide', 'super_admin')
      AND u.is_deleted = false
  ) THEN
    RAISE EXCEPTION 'Teacher not found' USING ERRCODE = '22023';
  END IF;

  RETURN private.find_or_create_household_teacher_conversation_impl(
    p_student_id, p_teacher_id, v_caller
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.find_or_create_household_teacher_conversation(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.find_or_create_household_teacher_conversation(uuid, uuid, uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. get_all_teacher_assignments: every student's teacher and classroom.
--    Only the staff app uses it.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_all_teacher_assignments()
RETURNS TABLE (
  assignment_id uuid,
  teacher_id uuid,
  teacher_name text,
  student_id uuid,
  program text,
  classroom text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT (private.is_trusted_server_caller() OR private.caller_is_staff()) THEN
    RAISE EXCEPTION 'get_all_teacher_assignments: staff only' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT
      ts.id,
      ts.teacher_id,
      u.full_name,
      ts.student_id,
      ts.program,
      ts.classroom
    FROM teachers.teacher_students ts
    JOIN admin.users u ON u.id = ts.teacher_id
    WHERE ts.is_deleted = false
      AND u.is_deleted = false
      AND u.role IN ('teacher', 'super_admin');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_all_teacher_assignments() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_all_teacher_assignments() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. teachers.get_*_for_parent(parent_uid): used by the RLS policies
--    parents_read_teacher_roster / parents_read_classmates with auth.uid(),
--    so authenticated keeps EXECUTE. Called directly with someone else's id
--    they now return nothing.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION teachers.get_teacher_ids_for_parent(parent_uid uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = teachers, admin, public
AS $$
  SELECT DISTINCT ts.teacher_id
  FROM teachers.teacher_students ts
  INNER JOIN admin.students s ON s.id = ts.student_id
  WHERE s.parent_id = parent_uid
    AND ts.is_deleted = false
    AND (parent_uid = auth.uid() OR private.is_trusted_server_caller());
$$;

CREATE OR REPLACE FUNCTION teachers.get_classmate_ids_for_parent(parent_uid uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = teachers, admin, public
AS $$
  SELECT DISTINCT ts2.student_id
  FROM teachers.teacher_students ts2
  WHERE ts2.teacher_id IN (
    SELECT DISTINCT ts1.teacher_id
    FROM teachers.teacher_students ts1
    INNER JOIN admin.students s ON s.id = ts1.student_id
    WHERE s.parent_id = parent_uid
      AND ts1.is_deleted = false
  )
  AND ts2.is_deleted = false
  AND (parent_uid = auth.uid() OR private.is_trusted_server_caller());
$$;

REVOKE EXECUTE ON FUNCTION teachers.get_teacher_ids_for_parent(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION teachers.get_classmate_ids_for_parent(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION teachers.get_teacher_ids_for_parent(uuid) TO authenticated, service_role;
GRANT  EXECUTE ON FUNCTION teachers.get_classmate_ids_for_parent(uuid) TO authenticated, service_role;
