-- Lock down the remaining SECURITY DEFINER functions that anon could execute
-- (Supabase advisor lint anon_security_definer_function_executable, 22 left
-- after 20261212160440_lock_down_secdef_rpcs.sql), and stop signed-in users
-- from reading the member list of channels they are not in.
--
-- Rules applied (same as the previous lockdown):
--   * Nobody anonymous calls any of these. EXECUTE is revoked from PUBLIC and
--     anon and granted to the roles that do call them.
--   * Functions with no callers lose authenticated as well.
--   * Functions that changed or returned other people's data now check
--     auth.uid(); service-role and direct database callers keep working
--     through private.is_trusted_server_caller().
--   * Role helpers used in RLS policies keep EXECUTE for authenticated. The
--     policies that applied them "TO public" now apply "TO authenticated", so
--     an anon query on those tables never calls a function anon can't run.
--     (anon could never pass those policies: the helpers return false
--     without a signed-in user.)
--   * Functions rewritten or touched here get SET search_path = ''. Their
--     bodies already use schema-qualified names.
--
-- Depends on private.is_trusted_server_caller() and private.caller_is_staff()
-- from 20261212160440_lock_down_secdef_rpcs.sql.

-- ---------------------------------------------------------------------------
-- 1. soft_delete_inventory_item: anyone, anon included, could soft-delete any
--    inventory item. Now teachers / super admins only, like the RLS policy
--    "staff can soft delete items". Callers: mobile staff inventory.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.soft_delete_inventory_item(item_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT (private.is_trusted_server_caller() OR inventory.is_teacher_or_admin()) THEN
    RAISE EXCEPTION 'soft_delete_inventory_item: staff only' USING ERRCODE = '42501';
  END IF;

  UPDATE inventory.items
  SET is_deleted = true
  WHERE id = item_id AND is_deleted = false;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.soft_delete_inventory_item(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.soft_delete_inventory_item(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. get_channel_members: any signed-in user could read the members (and
--    their children's names and photos) of any channel. Now only members of
--    the channel, someone acting for a member (dashboard grantee), staff, and
--    the web server (service role). The mobile channel list only needs a
--    count, which get_channel_member_count gives without names.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_channel_members(p_channel_id uuid)
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT (
    private.is_trusted_server_caller()
    OR private.caller_is_staff()
    OR EXISTS (
      SELECT 1 FROM messaging.channel_members cm
      WHERE cm.channel_id = p_channel_id
        AND (cm.user_id = auth.uid() OR parent_app.can_act_as_parent(cm.user_id))
    )
  ) THEN
    RAISE EXCEPTION 'get_channel_members: channel members only' USING ERRCODE = '42501';
  END IF;

  RETURN (
    SELECT json_agg(row_to_json(t))
    FROM (
      SELECT
        u.id,
        u.full_name,
        u.profile_image_url,
        u.role,
        COALESCE(
          (
            SELECT json_agg(json_build_object(
              'id',                s.id,
              'child_legal_name',  COALESCE(
                NULLIF(TRIM(a.preferred_name), ''),
                s.child_legal_name
              ),
              'profile_image_url', s.profile_image_url
            ) ORDER BY s.child_legal_name)
            FROM admin.students s
            LEFT JOIN LATERAL (
              SELECT preferred_name
              FROM parent_app.applications
              WHERE student_id = s.id
                AND status = 'enrolled'
              ORDER BY updated_at DESC NULLS LAST
              LIMIT 1
            ) a ON true
            WHERE s.parent_id = u.id
              AND s.is_deleted = false
          ),
          '[]'::json
        ) AS children
      FROM messaging.channel_members cm
      JOIN admin.users u ON u.id = cm.user_id
      WHERE cm.channel_id = p_channel_id
        AND u.is_deleted = false
        AND u.id != '893f483e-2724-428f-a2f9-4333831501c7'
      ORDER BY u.full_name
    ) t
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_channel_members(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_channel_members(uuid) TO authenticated, service_role;

-- Member count of any channel (channels are listed to every signed-in user).
-- Counts exactly the rows get_channel_members returns, including its
-- exclusion of the 893f483e-… account.
CREATE OR REPLACE FUNCTION public.get_channel_member_count(p_channel_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT count(*)::integer
  FROM messaging.channel_members cm
  JOIN admin.users u ON u.id = cm.user_id
  WHERE cm.channel_id = p_channel_id
    AND u.is_deleted = false
    AND u.id != '893f483e-2724-428f-a2f9-4333831501c7';
$$;

REVOKE EXECUTE ON FUNCTION public.get_channel_member_count(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_channel_member_count(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. messaging.is_participant(conv_id, uid): anyone could ask whether any user
--    is in any conversation. Every policy calls it with auth.uid(); for any
--    other uid it now answers false (except for trusted server callers).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION messaging.is_participant(conv_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (uid = auth.uid() OR private.is_trusted_server_caller())
     AND EXISTS (
       SELECT 1 FROM messaging.conversation_participants
       WHERE conversation_id = conv_id AND user_id = uid
     );
$$;

REVOKE EXECUTE ON FUNCTION messaging.is_participant(uuid, uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION messaging.is_participant(uuid, uuid) TO authenticated, service_role;

ALTER POLICY "participant can read participants" ON messaging.conversation_participants TO authenticated;
ALTER POLICY "participant can read conversation" ON messaging.conversations TO authenticated;
ALTER POLICY "Participants can mark messages read" ON messaging.messages TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. Conversations.
--    public.find_or_create_conversation: mobile (parent and staff compose).
--    Already requires auth.uid(); anon loses it.
--    messaging.find_or_create_conversation: an older copy without the
--    household rules (no kind, no household members). No callers; any
--    signed-in user could use it to open a thread that skips those rules.
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.find_or_create_conversation(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.find_or_create_conversation(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION messaging.find_or_create_conversation(uuid) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION messaging.find_or_create_conversation(uuid) TO service_role;
ALTER FUNCTION messaging.find_or_create_conversation(uuid) SET search_path = '';

-- ---------------------------------------------------------------------------
-- 5. Photos and reels.
--    get_all_school_photos / get_teacher_photos returned every school photo
--    with the tagged children's legal names, photos and photo-consent level
--    to anon. Callers: mobile parent gallery + staff photos (session), web
--    (service role). anon loses them.
--    get_reels_with_authors: every reel with its storage URL and the
--    teacher's name. No callers; only the service role keeps it.
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.get_all_school_photos() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_all_school_photos() TO authenticated, service_role;
ALTER FUNCTION public.get_all_school_photos() SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.get_teacher_photos(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_teacher_photos(uuid) TO authenticated, service_role;
ALTER FUNCTION public.get_teacher_photos(uuid) SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.get_reels_with_authors() FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.get_reels_with_authors() TO service_role;
ALTER FUNCTION public.get_reels_with_authors() SET search_path = '';

-- ---------------------------------------------------------------------------
-- 6. Self-service writes that already check auth.uid() / can_act_as_parent.
--    Nothing to fix in the bodies; anon loses them. Callers: mobile.
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.update_student_profile_fields(
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_student_profile_fields(
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text
) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.update_student_profile_image(uuid, text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.update_student_profile_image(uuid, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.update_user_profile_image(text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.update_user_profile_image(text) TO authenticated, service_role;
ALTER FUNCTION public.update_user_profile_image(text) SET search_path = '';

REVOKE EXECUTE ON FUNCTION feed.delete_own_post(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION feed.delete_own_post(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION feed.moderate_delete_post(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION feed.moderate_delete_post(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. Role helpers. They only say whether the caller (auth.uid()) has a role,
--    so they leak nothing, but anon has no use for them. RLS policies call
--    them for authenticated, so authenticated keeps EXECUTE.
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION budget.is_super_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION inventory.is_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION inventory.is_teacher_or_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION care_log.is_teacher_or_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION newsletters.is_teacher_or_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION reels.is_teacher_or_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION teachers.is_parent_of_my_student(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION teachers.is_teacher_of(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION budget.is_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION inventory.is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION inventory.is_teacher_or_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION care_log.is_teacher_or_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION newsletters.is_teacher_or_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION reels.is_teacher_or_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION teachers.is_parent_of_my_student(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION teachers.is_teacher_of(uuid) TO authenticated, service_role;

ALTER FUNCTION public.is_staff() SET search_path = '';
ALTER FUNCTION public.is_super_admin() SET search_path = '';
ALTER FUNCTION budget.is_super_admin() SET search_path = '';
ALTER FUNCTION inventory.is_admin() SET search_path = '';
ALTER FUNCTION inventory.is_teacher_or_admin() SET search_path = '';
ALTER FUNCTION care_log.is_teacher_or_admin() SET search_path = '';
ALTER FUNCTION newsletters.is_teacher_or_admin() SET search_path = '';
ALTER FUNCTION reels.is_teacher_or_admin() SET search_path = '';

-- Policies that call these helpers "TO public": anon has table privileges on
-- calendar.events (and the public-role policy is evaluated for anon), so
-- without this an anon read of calendar.events would fail instead of
-- returning no rows. The others are retargeted for the same reason, should
-- anon ever be granted those tables.
ALTER POLICY super_admin_only_calendar_events ON calendar.events TO authenticated;
ALTER POLICY "staff can soft delete items" ON inventory.items TO authenticated;
ALTER POLICY super_admin_only_expenses ON budget.expenses TO authenticated;
ALTER POLICY super_admin_only_income ON budget.income TO authenticated;
ALTER POLICY super_admin_only_line_items ON budget.line_items TO authenticated;
ALTER POLICY super_admin_only_settings ON budget.settings TO authenticated;

-- budget.pnl_* were created outside migrations (they exist live only), so a
-- fresh database (local, e2e) doesn't have them: retarget them only if present.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['pnl_expense_lines', 'pnl_forecasts', 'pnl_revenue_extras', 'pnl_tuition_rows'] LOOP
    IF to_regclass('budget.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON budget.%I TO authenticated', 'super_admin_' || t, t);
    END IF;
  END LOOP;
END $$;
