-- Linked accounts (dashboard access grantees) take part in the owner's teacher conversations.
--
-- Participant rules
--   * The owner's "teacher conversations" are:
--       - every household_teacher thread for a student whose parent_id is the owner, and
--       - every direct thread the owner is in that has a staff member (teacher, super_admin,
--         teacher_aide) and no one outside the owner's household other than staff.
--   * Every active grantee of the owner is a participant in each of those threads, so the
--     grantee can read and send there and the send-message-notification trigger (which pushes
--     to every participant except the sender) reaches them.
--   * New direct threads between a parent household and staff include the whole household
--     (owner + active grantees), as household_teacher threads already do.
--   * On revoke the grantee is removed from the owner's teacher conversations
--     (public.remove_grantee_conversations, called by the app after the grant is revoked).
--
-- Because direct threads can now have more than two participants, the conversation list RPCs
-- choose "the other person" outside the viewer's household (and prefer the main account
-- over a grantee), and find_or_create_conversation finds the household thread instead of
-- only exact two-person threads.

-- ─── Helpers ────────────────────────────────────────────────────────────────

-- The household a user belongs to: the main account plus its active grantees.
-- A user with no grant is a household of one.
CREATE OR REPLACE FUNCTION messaging.household_member_ids(p_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = messaging, parent_app, public
AS $$
  WITH owner AS (
    SELECT COALESCE(
      (
        SELECT dag.owner_id
        FROM parent_app.dashboard_access_grants dag
        WHERE dag.grantee_id = p_user_id
          AND dag.status = 'active'
        ORDER BY dag.accepted_at DESC NULLS LAST
        LIMIT 1
      ),
      p_user_id
    ) AS id
  )
  SELECT p_user_id
  UNION
  SELECT owner.id FROM owner
  UNION
  SELECT dag.grantee_id
  FROM parent_app.dashboard_access_grants dag
  JOIN owner ON dag.owner_id = owner.id
  WHERE dag.status = 'active'
    AND dag.grantee_id IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION messaging.household_member_ids(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION messaging.household_member_ids(uuid) TO service_role;

CREATE OR REPLACE FUNCTION messaging.is_staff_user(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = admin, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM admin.users u
    WHERE u.id = p_user_id
      AND u.role IN ('teacher', 'super_admin', 'teacher_aide')
  );
$$;

REVOKE ALL ON FUNCTION messaging.is_staff_user(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION messaging.is_staff_user(uuid) TO service_role;

-- ─── Add / remove a grantee on the owner's teacher conversations ────────────

-- Adds p_grantee_id to the owner's teacher conversations. Only acts while the grant is active.
-- Returns the number of participant rows added. Called by acceptDashboardInvite (service role).
CREATE OR REPLACE FUNCTION public.add_grantee_to_owner_conversations(
  p_owner_id uuid,
  p_grantee_id uuid
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = messaging, admin, parent_app, public
AS $$
DECLARE
  added integer := 0;
  n integer;
BEGIN
  IF p_owner_id IS NULL OR p_grantee_id IS NULL OR p_owner_id = p_grantee_id THEN
    RETURN 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM parent_app.dashboard_access_grants dag
    WHERE dag.owner_id = p_owner_id
      AND dag.grantee_id = p_grantee_id
      AND dag.status = 'active'
  ) THEN
    RETURN 0;
  END IF;

  -- Household threads for the owner's children.
  INSERT INTO messaging.conversation_participants (conversation_id, user_id)
  SELECT c.id, p_grantee_id
  FROM messaging.conversations c
  JOIN admin.students s ON s.id = c.student_id
  WHERE c.kind = 'household_teacher'
    AND s.parent_id = p_owner_id
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  added := added + n;

  -- Direct threads between the owner and staff (no outsiders in them).
  INSERT INTO messaging.conversation_participants (conversation_id, user_id)
  SELECT c.id, p_grantee_id
  FROM messaging.conversations c
  WHERE c.kind = 'direct'
    AND EXISTS (
      SELECT 1 FROM messaging.conversation_participants cp
      WHERE cp.conversation_id = c.id AND cp.user_id = p_owner_id
    )
    AND EXISTS (
      SELECT 1 FROM messaging.conversation_participants cp
      WHERE cp.conversation_id = c.id AND messaging.is_staff_user(cp.user_id)
    )
    AND NOT EXISTS (
      SELECT 1 FROM messaging.conversation_participants cp
      WHERE cp.conversation_id = c.id
        AND cp.user_id NOT IN (SELECT messaging.household_member_ids(p_owner_id))
        AND NOT messaging.is_staff_user(cp.user_id)
    )
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  added := added + n;

  RETURN added;
END;
$$;

REVOKE ALL ON FUNCTION public.add_grantee_to_owner_conversations(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_grantee_to_owner_conversations(uuid, uuid) TO service_role;

-- Removes p_grantee_id from the owner's teacher conversations. Refuses while the grant is
-- still active. Returns the number of participant rows removed. Called by
-- revokeDashboardAccess (service role) after the grant is marked revoked.
CREATE OR REPLACE FUNCTION public.remove_grantee_from_owner_conversations(
  p_owner_id uuid,
  p_grantee_id uuid
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = messaging, admin, parent_app, public
AS $$
DECLARE
  removed integer := 0;
BEGIN
  IF p_owner_id IS NULL OR p_grantee_id IS NULL OR p_owner_id = p_grantee_id THEN
    RETURN 0;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM parent_app.dashboard_access_grants dag
    WHERE dag.owner_id = p_owner_id
      AND dag.grantee_id = p_grantee_id
      AND dag.status = 'active'
  ) THEN
    RETURN 0;
  END IF;

  DELETE FROM messaging.conversation_participants cp
  WHERE cp.user_id = p_grantee_id
    AND cp.conversation_id IN (
      SELECT c.id
      FROM messaging.conversations c
      JOIN admin.students s ON s.id = c.student_id
      WHERE c.kind = 'household_teacher'
        AND s.parent_id = p_owner_id
      UNION
      SELECT c.id
      FROM messaging.conversations c
      WHERE c.kind = 'direct'
        AND EXISTS (
          SELECT 1 FROM messaging.conversation_participants o
          WHERE o.conversation_id = c.id AND o.user_id = p_owner_id
        )
        AND EXISTS (
          SELECT 1 FROM messaging.conversation_participants st
          WHERE st.conversation_id = c.id AND messaging.is_staff_user(st.user_id)
        )
    );
  GET DIAGNOSTICS removed = ROW_COUNT;

  RETURN removed;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_grantee_from_owner_conversations(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_grantee_from_owner_conversations(uuid, uuid) TO service_role;

-- ─── Conversation lists: pick "the other person" outside the viewer's household ──

CREATE OR REPLACE FUNCTION public.get_conversations_with_meta(p_user_id uuid)
RETURNS TABLE (
  conversation_id uuid,
  updated_at timestamptz,
  other_user_id uuid,
  other_full_name text,
  other_role text,
  other_profile_image_url text,
  last_message_body text,
  last_message_created_at timestamptz,
  last_message_sender_id uuid,
  unread_count bigint,
  is_group boolean,
  display_name text,
  student_id uuid,
  teacher_id uuid,
  participant_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = messaging, admin, parent_app, public
AS $$
  WITH household AS (
    SELECT messaging.household_member_ids(p_user_id) AS user_id
  )
  SELECT
    c.id                          AS conversation_id,
    c.updated_at,
    CASE WHEN c.kind = 'household_teacher' THEN NULL ELSE ou.id END AS other_user_id,
    CASE WHEN c.kind = 'household_teacher' THEN NULL ELSE ou.full_name END AS other_full_name,
    CASE WHEN c.kind = 'household_teacher' THEN NULL ELSE ou.role END AS other_role,
    CASE
      WHEN c.kind = 'household_teacher' THEN NULL
      ELSE COALESCE(
        ou.profile_image_url,
        CASE WHEN ou.role = 'parent'
          THEN (
            SELECT s.profile_image_url
            FROM admin.students s
            WHERE s.parent_id = ou.id
              AND s.is_deleted = false
              AND s.profile_image_url IS NOT NULL
            LIMIT 1
          )
        END
      )
    END                           AS other_profile_image_url,
    lm.body                       AS last_message_body,
    lm.created_at                 AS last_message_created_at,
    lm.sender_id                  AS last_message_sender_id,
    (
      SELECT COUNT(*)
      FROM messaging.messages m2
      WHERE m2.conversation_id = c.id
        AND m2.sender_id != p_user_id
        AND m2.read_at IS NULL
    )                             AS unread_count,
    (c.kind = 'household_teacher') AS is_group,
    CASE
      WHEN c.kind = 'household_teacher' THEN (
        SELECT TRIM(
          COALESCE(st.child_legal_name, 'Student')
          || ' · '
          || COALESCE(tu.full_name, 'Teacher')
        )
        FROM admin.students st
        LEFT JOIN admin.users tu ON tu.id = c.teacher_id
        WHERE st.id = c.student_id
      )
      ELSE NULL
    END                           AS display_name,
    c.student_id,
    c.teacher_id,
    (
      SELECT COUNT(*)
      FROM messaging.conversation_participants cp3
      WHERE cp3.conversation_id = c.id
    )                             AS participant_count
  FROM messaging.conversation_participants cp
  JOIN messaging.conversations c ON c.id = cp.conversation_id
  LEFT JOIN LATERAL (
    SELECT cp2.user_id
    FROM messaging.conversation_participants cp2
    WHERE cp2.conversation_id = c.id
      AND cp2.user_id != p_user_id
    ORDER BY
      (cp2.user_id IN (SELECT h.user_id FROM household h)),
      EXISTS (
        SELECT 1 FROM parent_app.dashboard_access_grants g
        WHERE g.grantee_id = cp2.user_id AND g.status = 'active'
      ),
      cp2.user_id
    LIMIT 1
  ) other_part ON c.kind <> 'household_teacher'
  LEFT JOIN admin.users ou ON ou.id = other_part.user_id
  LEFT JOIN LATERAL (
    SELECT body, created_at, sender_id
    FROM messaging.messages m
    WHERE m.conversation_id = c.id
    ORDER BY m.created_at DESC
    LIMIT 1
  ) lm ON true
  WHERE cp.user_id = p_user_id
  ORDER BY lm.created_at DESC NULLS LAST;
$$;

GRANT ALL ON FUNCTION public.get_conversations_with_meta(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_conversation_list(p_user_id uuid)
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
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = messaging, admin, parent_app, public
AS $$
  WITH my_convs AS (
    SELECT conversation_id
    FROM messaging.conversation_participants
    WHERE user_id = p_user_id
  ),
  household AS (
    SELECT messaging.household_member_ids(p_user_id) AS user_id
  ),
  last_msgs AS (
    SELECT DISTINCT ON (conversation_id)
      conversation_id, body, created_at
    FROM messaging.messages
    WHERE conversation_id IN (SELECT conversation_id FROM my_convs)
    ORDER BY conversation_id, created_at DESC
  ),
  unread AS (
    SELECT conversation_id, COUNT(*) AS cnt
    FROM messaging.messages
    WHERE conversation_id IN (SELECT conversation_id FROM my_convs)
      AND sender_id <> p_user_id
      AND read_at IS NULL
    GROUP BY conversation_id
  )
  SELECT
    c.id,
    CASE WHEN c.kind = 'household_teacher' THEN NULL ELSE ou.id END AS other_user_id,
    CASE
      WHEN c.kind = 'household_teacher' THEN (
        SELECT TRIM(
          COALESCE(st.child_legal_name, 'Student')
          || ' · '
          || COALESCE(tu.full_name, 'Teacher')
        )
        FROM admin.students st
        LEFT JOIN admin.users tu ON tu.id = c.teacher_id
        WHERE st.id = c.student_id
      )
      ELSE ou.full_name
    END AS other_user_name,
    CASE WHEN c.kind = 'household_teacher' THEN NULL ELSE ou.profile_image_url END AS other_user_profile_image,
    lm.body AS last_message_preview,
    COALESCE(lm.created_at, c.updated_at) AS last_message_at,
    COALESCE(ur.cnt, 0) AS unread_count,
    (c.kind = 'household_teacher') AS is_group,
    CASE
      WHEN c.kind = 'household_teacher' THEN (
        SELECT TRIM(
          COALESCE(st.child_legal_name, 'Student')
          || ' · '
          || COALESCE(tu.full_name, 'Teacher')
        )
        FROM admin.students st
        LEFT JOIN admin.users tu ON tu.id = c.teacher_id
        WHERE st.id = c.student_id
      )
      ELSE NULL
    END AS display_name,
    c.student_id,
    c.teacher_id,
    (
      SELECT COUNT(*)
      FROM messaging.conversation_participants cp3
      WHERE cp3.conversation_id = c.id
    ) AS participant_count
  FROM messaging.conversations c
  JOIN my_convs mc ON mc.conversation_id = c.id
  LEFT JOIN LATERAL (
    SELECT cp2.user_id
    FROM messaging.conversation_participants cp2
    WHERE cp2.conversation_id = c.id
      AND cp2.user_id <> p_user_id
    ORDER BY
      (cp2.user_id IN (SELECT h.user_id FROM household h)),
      EXISTS (
        SELECT 1 FROM parent_app.dashboard_access_grants g
        WHERE g.grantee_id = cp2.user_id AND g.status = 'active'
      ),
      cp2.user_id
    LIMIT 1
  ) other_part ON c.kind <> 'household_teacher'
  LEFT JOIN admin.users ou ON ou.id = other_part.user_id
  LEFT JOIN last_msgs lm ON lm.conversation_id = c.id
  LEFT JOIN unread ur ON ur.conversation_id = c.id
  ORDER BY COALESCE(lm.created_at, c.updated_at) DESC;
$$;

GRANT ALL ON FUNCTION public.get_conversation_list(uuid) TO anon, authenticated, service_role;

-- ─── find_or_create_conversation: household-aware direct threads ────────────
-- Finds a direct thread between the caller and other_user_id whose participants all belong
-- to one of the two households (so a teacher messaging the owner, or a grantee messaging a
-- teacher, lands in the shared household thread). A new thread between a parent household
-- and staff includes the whole parent household.

CREATE OR REPLACE FUNCTION public.find_or_create_conversation(other_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = messaging, admin, parent_app, public
AS $$
DECLARE
  conv_id uuid;
  my_id uuid := auth.uid();
  me_staff boolean;
  other_staff boolean;
BEGIN
  IF my_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT c.id INTO conv_id
  FROM messaging.conversations c
  WHERE c.kind = 'direct'
    AND EXISTS (
      SELECT 1 FROM messaging.conversation_participants cp
      WHERE cp.conversation_id = c.id AND cp.user_id = my_id
    )
    AND EXISTS (
      SELECT 1 FROM messaging.conversation_participants cp
      WHERE cp.conversation_id = c.id AND cp.user_id = other_user_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM messaging.conversation_participants cp
      WHERE cp.conversation_id = c.id
        AND cp.user_id NOT IN (SELECT messaging.household_member_ids(my_id))
        AND cp.user_id NOT IN (SELECT messaging.household_member_ids(other_user_id))
    )
  ORDER BY
    (SELECT COUNT(*) FROM messaging.conversation_participants cp WHERE cp.conversation_id = c.id) DESC,
    c.updated_at DESC NULLS LAST
  LIMIT 1;

  IF conv_id IS NULL THEN
    INSERT INTO messaging.conversations (kind)
    VALUES ('direct')
    RETURNING id INTO conv_id;

    INSERT INTO messaging.conversation_participants (conversation_id, user_id)
    VALUES (conv_id, my_id), (conv_id, other_user_id)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Parent household <-> staff threads include the whole parent household.
  me_staff := messaging.is_staff_user(my_id);
  other_staff := messaging.is_staff_user(other_user_id);

  IF other_staff AND NOT me_staff THEN
    INSERT INTO messaging.conversation_participants (conversation_id, user_id)
    SELECT conv_id, h FROM messaging.household_member_ids(my_id) h
    ON CONFLICT DO NOTHING;
  ELSIF me_staff AND NOT other_staff THEN
    INSERT INTO messaging.conversation_participants (conversation_id, user_id)
    SELECT conv_id, h FROM messaging.household_member_ids(other_user_id) h
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN conv_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.find_or_create_conversation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_or_create_conversation(uuid) TO service_role;

-- ─── Backfill: every active grantee joins the owner's existing teacher conversations ──

SELECT public.add_grantee_to_owner_conversations(dag.owner_id, dag.grantee_id)
FROM parent_app.dashboard_access_grants dag
WHERE dag.status = 'active'
  AND dag.grantee_id IS NOT NULL
  AND dag.grantee_id <> dag.owner_id;

-- ─── Cleanup: drop grantees' empty one-on-one staff threads ──────────────────
-- Some grantees have direct threads with a staff member that were opened but never used
-- (no messages, just the grantee and the staff member). After the backfill above they would
-- sit in the inbox next to the household's real thread with the same staff member. Removing
-- them loses nothing (no messages; participants cascade), and find_or_create_conversation
-- now lands new messages in the shared household thread. Grantee threads that have messages
-- are left alone: they are the grantee's own private conversations.

DELETE FROM messaging.conversations c
WHERE c.kind = 'direct'
  AND NOT EXISTS (SELECT 1 FROM messaging.messages m WHERE m.conversation_id = c.id)
  AND (SELECT COUNT(*) FROM messaging.conversation_participants cp WHERE cp.conversation_id = c.id) = 2
  AND EXISTS (
    SELECT 1
    FROM messaging.conversation_participants cp
    JOIN parent_app.dashboard_access_grants dag
      ON dag.grantee_id = cp.user_id AND dag.status = 'active'
    WHERE cp.conversation_id = c.id
  )
  AND EXISTS (
    SELECT 1 FROM messaging.conversation_participants cp
    WHERE cp.conversation_id = c.id AND messaging.is_staff_user(cp.user_id)
  );
