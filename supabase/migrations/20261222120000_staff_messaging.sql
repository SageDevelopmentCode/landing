-- Staff-only messaging: one-on-one (staff_direct) and group (staff_group) chats.
--
-- Staff chats are their own conversation kinds with their own access rule:
--   * only people listed as participants, and only while they are active staff
--     (teacher, teacher_aide, super_admin; not deleted);
--   * no dashboard-grant access (linked family accounts) and no super-admin
--     override: a super admin only sees staff chats they belong to;
--   * someone added later only sees messages sent after they joined.
-- Parent kinds (direct, household_teacher) keep exactly the rules they had.
--
-- Triggers back this up for code that bypasses RLS (service role): a non-staff
-- participant, a kind change or a public attachment link is refused.

-- ─── Schema ─────────────────────────────────────────────────────────────────

ALTER TABLE messaging.conversations
  DROP CONSTRAINT conversations_kind_check,
  ADD CONSTRAINT conversations_kind_check
    CHECK (kind IN ('direct', 'household_teacher', 'staff_direct', 'staff_group')),
  ADD COLUMN name text,
  ADD COLUMN owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD CONSTRAINT conversations_staff_group_name_check
    CHECK (kind <> 'staff_group' OR (name IS NOT NULL AND char_length(btrim(name)) BETWEEN 1 AND 60));

-- joined_at stays NULL ("from the start") for rows that already exist.
ALTER TABLE messaging.conversation_participants
  ADD COLUMN joined_at timestamptz,
  ADD COLUMN last_read_at timestamptz;
ALTER TABLE messaging.conversation_participants ALTER COLUMN joined_at SET DEFAULT now();

COMMENT ON COLUMN messaging.conversation_participants.joined_at IS
  'Staff chats only show messages from this time on. NULL = from the start.';
COMMENT ON COLUMN messaging.conversation_participants.last_read_at IS
  'Per-person read state, used by staff_group (messages.read_at is shared by everyone).';

-- ─── Helpers ────────────────────────────────────────────────────────────────

CREATE FUNCTION messaging.is_active_staff(p_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM admin.users u
    WHERE u.id = p_user_id
      AND u.role IN ('teacher', 'teacher_aide', 'super_admin')
      AND u.is_deleted = false
  );
$$;

CREATE FUNCTION messaging.is_staff_conversation(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM messaging.conversations c
    WHERE c.id = p_conversation_id AND c.kind IN ('staff_direct', 'staff_group')
  );
$$;

REVOKE ALL ON FUNCTION messaging.is_active_staff(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION messaging.is_staff_conversation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION messaging.is_active_staff(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION messaging.is_staff_conversation(uuid) TO service_role;

-- ─── Existing staff-to-staff threads become staff chats ─────────────────────

UPDATE messaging.conversations c
SET kind = 'staff_direct'
WHERE c.kind = 'direct'
  AND (SELECT count(*) FROM messaging.conversation_participants cp WHERE cp.conversation_id = c.id) = 2
  AND NOT EXISTS (
    SELECT 1 FROM messaging.conversation_participants cp
    WHERE cp.conversation_id = c.id AND NOT messaging.is_staff_user(cp.user_id)
  );

-- ─── Access rules ───────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION messaging.is_participant(conv_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (uid = auth.uid() OR private.is_trusted_server_caller())
     AND EXISTS (
       SELECT 1 FROM messaging.conversation_participants
       WHERE conversation_id = conv_id AND user_id = uid
     )
     AND (NOT messaging.is_staff_conversation(conv_id) OR messaging.is_active_staff(uid));
$$;

CREATE OR REPLACE FUNCTION messaging.can_post_to_conversation(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
     AND CASE
       WHEN messaging.is_staff_conversation(p_conversation_id) THEN
         messaging.is_active_staff(auth.uid())
         AND EXISTS (
           SELECT 1 FROM messaging.conversation_participants cp
           WHERE cp.conversation_id = p_conversation_id AND cp.user_id = auth.uid()
         )
       ELSE EXISTS (
         SELECT 1
         FROM messaging.conversation_participants cp
         WHERE cp.conversation_id = p_conversation_id
           AND (
             cp.user_id = auth.uid()
             OR EXISTS (
               SELECT 1
               FROM parent_app.dashboard_access_grants g
               WHERE g.owner_id = cp.user_id
                 AND g.grantee_id = auth.uid()
                 AND g.status = 'active'
             )
           )
       )
     END;
$$;

CREATE OR REPLACE FUNCTION messaging.can_read_conversation(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT messaging.can_post_to_conversation(p_conversation_id)
      OR (
        NOT messaging.is_staff_conversation(p_conversation_id)
        AND EXISTS (
          SELECT 1
          FROM admin.users u
          WHERE u.id = auth.uid()
            AND u.role = 'super_admin'
            AND u.is_deleted = false
        )
      );
$$;

-- can_read_conversation plus the "only since you joined" rule for staff chats.
CREATE FUNCTION messaging.can_read_message(p_conversation_id uuid, p_created_at timestamptz)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT messaging.can_read_conversation(p_conversation_id)
     AND (
       NOT messaging.is_staff_conversation(p_conversation_id)
       OR EXISTS (
         SELECT 1 FROM messaging.conversation_participants cp
         WHERE cp.conversation_id = p_conversation_id
           AND cp.user_id = auth.uid()
           AND p_created_at >= COALESCE(cp.joined_at, '-infinity'::timestamptz)
       )
     );
$$;

REVOKE ALL ON FUNCTION messaging.can_read_message(uuid, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION messaging.can_read_message(uuid, timestamptz) TO authenticated, service_role;

DROP POLICY "participant can read messages" ON messaging.messages;
CREATE POLICY "participant can read messages"
  ON messaging.messages FOR SELECT TO authenticated
  USING (messaging.can_read_message(conversation_id, created_at));

-- Marking read is the only edit clients make. Before this, any participant
-- could rewrite the text of anyone's message in the thread.
REVOKE UPDATE ON messaging.messages FROM PUBLIC, anon, authenticated;
GRANT UPDATE (read_at) ON messaging.messages TO authenticated;

-- Conversations are only created by SECURITY DEFINER functions and the service role.
DROP POLICY IF EXISTS "authenticated_can_insert_conversations" ON messaging.conversations;
DROP POLICY IF EXISTS "participant can insert conversation" ON messaging.conversations;
REVOKE INSERT ON messaging.conversations FROM PUBLIC, anon, authenticated;

-- ─── Guards that also hold for the service role ─────────────────────────────

CREATE FUNCTION messaging.guard_staff_participant()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_kind text;
BEGIN
  SELECT c.kind INTO v_kind FROM messaging.conversations c WHERE c.id = NEW.conversation_id;
  IF v_kind IN ('staff_direct', 'staff_group') THEN
    IF NOT messaging.is_active_staff(NEW.user_id) THEN
      RAISE EXCEPTION 'Only active staff can be in a staff chat' USING ERRCODE = '42501';
    END IF;
    IF v_kind = 'staff_direct' AND (
      SELECT count(*) FROM messaging.conversation_participants cp
      WHERE cp.conversation_id = NEW.conversation_id AND cp.user_id <> NEW.user_id
    ) >= 2 THEN
      RAISE EXCEPTION 'A one-on-one staff chat has two people' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_staff_participant
  BEFORE INSERT OR UPDATE OF conversation_id, user_id ON messaging.conversation_participants
  FOR EACH ROW EXECUTE FUNCTION messaging.guard_staff_participant();

CREATE FUNCTION messaging.guard_staff_conversation_kind()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF NEW.kind <> OLD.kind
     AND (OLD.kind IN ('staff_direct', 'staff_group') OR NEW.kind IN ('staff_direct', 'staff_group')) THEN
    RAISE EXCEPTION 'A staff chat cannot change kind' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_staff_conversation_kind
  BEFORE UPDATE OF kind ON messaging.conversations
  FOR EACH ROW EXECUTE FUNCTION messaging.guard_staff_conversation_kind();

-- Staff chats store a private storage path (<sender>/<conversation>/<file>),
-- never a link. This refuses public-bucket links from older app versions, and
-- stops a message from pointing at a file that belongs to another chat.
CREATE FUNCTION messaging.guard_staff_message()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_prefix text := NEW.sender_id::text || '/' || NEW.conversation_id::text || '/';
BEGIN
  IF (NEW.image_url IS NOT NULL OR NEW.file_url IS NOT NULL)
     AND messaging.is_staff_conversation(NEW.conversation_id)
     AND NOT (
       starts_with(COALESCE(NEW.image_url, v_prefix), v_prefix)
       AND starts_with(COALESCE(NEW.file_url, v_prefix), v_prefix)
     ) THEN
    RAISE EXCEPTION 'Staff chat attachments must use private storage. Please update the app.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_staff_message
  BEFORE INSERT OR UPDATE OF image_url, file_url, conversation_id, sender_id ON messaging.messages
  FOR EACH ROW EXECUTE FUNCTION messaging.guard_staff_message();

REVOKE ALL ON FUNCTION messaging.guard_staff_participant() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION messaging.guard_staff_conversation_kind() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION messaging.guard_staff_message() FROM PUBLIC, anon, authenticated;

-- ─── Private attachments ────────────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public)
VALUES ('staff-message-attachments', 'staff-message-attachments', false)
ON CONFLICT (id) DO UPDATE SET public = false;

-- p_write: may the caller upload this path? Otherwise: may they open it?
CREATE FUNCTION messaging.can_access_staff_attachment(p_path text, p_write boolean)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_sender text := split_part(p_path, '/', 1);
  v_conv_text text := split_part(p_path, '/', 2);
  v_conv uuid;
BEGIN
  IF auth.uid() IS NULL OR v_sender !~ v_uuid OR v_conv_text !~ v_uuid THEN
    RETURN false;
  END IF;
  v_conv := v_conv_text::uuid;
  IF NOT messaging.is_staff_conversation(v_conv) OR NOT messaging.can_post_to_conversation(v_conv) THEN
    RETURN false;
  END IF;
  IF v_sender = auth.uid()::text THEN
    RETURN true;
  END IF;
  RETURN NOT p_write AND EXISTS (
    SELECT 1 FROM messaging.messages m
    WHERE m.conversation_id = v_conv
      AND (m.image_url = p_path OR m.file_url = p_path)
      AND messaging.can_read_message(m.conversation_id, m.created_at)
  );
END;
$$;

REVOKE ALL ON FUNCTION messaging.can_access_staff_attachment(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION messaging.can_access_staff_attachment(text, boolean) TO authenticated, service_role;

CREATE POLICY "Staff can upload staff chat attachments"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'staff-message-attachments' AND messaging.can_access_staff_attachment(name, true));

CREATE POLICY "Staff chat members can open attachments"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'staff-message-attachments' AND messaging.can_access_staff_attachment(name, false));

-- ─── Conversation lists (adds "kind") ───────────────────────────────────────

DROP FUNCTION public.get_conversation_list(uuid);
DROP FUNCTION private.get_conversation_list_impl(uuid);

CREATE FUNCTION private.get_conversation_list_impl(p_user_id uuid, p_include_staff boolean)
RETURNS TABLE (
  id uuid, other_user_id uuid, other_user_name text, other_user_profile_image text,
  last_message_preview text, last_message_at timestamptz, unread_count bigint, is_group boolean,
  display_name text, student_id uuid, teacher_id uuid, participant_count bigint, kind text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = messaging, admin, parent_app, public
AS $$
  WITH my_convs AS (
    SELECT cp.conversation_id, c.kind,
           c.kind IN ('staff_direct', 'staff_group') AS is_staff,
           COALESCE(cp.joined_at, '-infinity'::timestamptz) AS joined_at,
           cp.last_read_at
    FROM messaging.conversation_participants cp
    JOIN messaging.conversations c ON c.id = cp.conversation_id
    WHERE cp.user_id = p_user_id
      AND (
        c.kind NOT IN ('staff_direct', 'staff_group')
        OR (p_include_staff AND messaging.is_active_staff(p_user_id))
      )
  ),
  household AS (
    SELECT messaging.household_member_ids(p_user_id) AS user_id
  ),
  visible AS (
    SELECT m.conversation_id, m.body, m.created_at, m.sender_id, m.read_at, mc.kind, mc.last_read_at
    FROM messaging.messages m
    JOIN my_convs mc ON mc.conversation_id = m.conversation_id
    WHERE NOT mc.is_staff OR m.created_at >= mc.joined_at
  ),
  last_msgs AS (
    SELECT DISTINCT ON (conversation_id) conversation_id, body, created_at
    FROM visible
    ORDER BY conversation_id, created_at DESC
  ),
  unread AS (
    SELECT conversation_id, COUNT(*) AS cnt
    FROM visible
    WHERE sender_id <> p_user_id
      AND CASE WHEN kind = 'staff_group'
            THEN last_read_at IS NULL OR created_at > last_read_at
            ELSE read_at IS NULL
          END
    GROUP BY conversation_id
  ),
  labels AS (
    SELECT c.id AS conversation_id,
      CASE
        WHEN c.kind = 'staff_group' THEN c.name
        WHEN c.kind = 'household_teacher' THEN (
          SELECT TRIM(
            COALESCE(st.child_legal_name, 'Student') || ' · ' || COALESCE(tu.full_name, 'Teacher')
          )
          FROM admin.students st
          LEFT JOIN admin.users tu ON tu.id = c.teacher_id
          WHERE st.id = c.student_id
        )
      END AS label
    FROM messaging.conversations c
    JOIN my_convs mc ON mc.conversation_id = c.id
  )
  SELECT
    c.id,
    ou.id AS other_user_id,
    CASE WHEN c.kind IN ('household_teacher', 'staff_group') THEN lb.label ELSE ou.full_name END AS other_user_name,
    ou.profile_image_url AS other_user_profile_image,
    lm.body AS last_message_preview,
    COALESCE(lm.created_at, c.updated_at) AS last_message_at,
    COALESCE(ur.cnt, 0) AS unread_count,
    c.kind IN ('household_teacher', 'staff_group') AS is_group,
    lb.label AS display_name,
    c.student_id,
    c.teacher_id,
    (
      SELECT COUNT(*)
      FROM messaging.conversation_participants cp3
      WHERE cp3.conversation_id = c.id
        AND (NOT mc.is_staff OR messaging.is_active_staff(cp3.user_id))
    ) AS participant_count,
    c.kind
  FROM messaging.conversations c
  JOIN my_convs mc ON mc.conversation_id = c.id
  JOIN labels lb ON lb.conversation_id = c.id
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
  ) other_part ON c.kind NOT IN ('household_teacher', 'staff_group')
  LEFT JOIN admin.users ou ON ou.id = other_part.user_id
  LEFT JOIN last_msgs lm ON lm.conversation_id = c.id
  LEFT JOIN unread ur ON ur.conversation_id = c.id
  ORDER BY COALESCE(lm.created_at, c.updated_at) DESC;
$$;

REVOKE ALL ON FUNCTION private.get_conversation_list_impl(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.get_conversation_list_impl(uuid, boolean) TO service_role;

CREATE FUNCTION public.get_conversation_list(p_user_id uuid)
RETURNS TABLE (
  id uuid, other_user_id uuid, other_user_name text, other_user_profile_image text,
  last_message_preview text, last_message_at timestamptz, unread_count bigint, is_group boolean,
  display_name text, student_id uuid, teacher_id uuid, participant_count bigint, kind text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  PERFORM private.assert_may_act_for(p_user_id);
  -- Acting for someone else ("view as") never includes their staff chats.
  RETURN QUERY SELECT * FROM private.get_conversation_list_impl(
    p_user_id, COALESCE(auth.uid() = p_user_id, false)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_conversation_list(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_conversation_list(uuid) TO authenticated, service_role;

-- Web inbox (service role only). The caller must drop staff kinds unless the
-- signed-in user is p_user_id; "kind" is returned for that.
DROP FUNCTION public.get_conversations_with_meta(uuid);
CREATE FUNCTION public.get_conversations_with_meta(p_user_id uuid)
RETURNS TABLE (
  conversation_id uuid, updated_at timestamptz, other_user_id uuid, other_full_name text,
  other_role text, other_profile_image_url text, last_message_body text,
  last_message_created_at timestamptz, last_message_sender_id uuid, unread_count bigint,
  is_group boolean, display_name text, student_id uuid, teacher_id uuid, participant_count bigint,
  kind text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = messaging, admin, parent_app, public
AS $$
  SELECT
    l.id,
    c.updated_at,
    l.other_user_id,
    ou.full_name,
    ou.role,
    COALESCE(
      ou.profile_image_url,
      CASE WHEN ou.role = 'parent' THEN (
        SELECT s.profile_image_url
        FROM admin.students s
        WHERE s.parent_id = ou.id
          AND s.is_deleted = false
          AND s.profile_image_url IS NOT NULL
        LIMIT 1
      ) END
    ),
    lm.body,
    lm.created_at,
    lm.sender_id,
    l.unread_count,
    l.is_group,
    l.display_name,
    l.student_id,
    l.teacher_id,
    l.participant_count,
    l.kind
  FROM private.get_conversation_list_impl(p_user_id, true) l
  JOIN messaging.conversations c ON c.id = l.id
  JOIN messaging.conversation_participants me ON me.conversation_id = l.id AND me.user_id = p_user_id
  LEFT JOIN admin.users ou ON ou.id = l.other_user_id
  LEFT JOIN LATERAL (
    SELECT m.body, m.created_at, m.sender_id
    FROM messaging.messages m
    WHERE m.conversation_id = l.id
      AND (
        l.kind NOT IN ('staff_direct', 'staff_group')
        OR m.created_at >= COALESCE(me.joined_at, '-infinity'::timestamptz)
      )
    ORDER BY m.created_at DESC
    LIMIT 1
  ) lm ON true
  ORDER BY lm.created_at DESC NULLS LAST;
$$;

REVOKE ALL ON FUNCTION public.get_conversations_with_meta(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_conversations_with_meta(uuid) TO service_role;

-- ─── Starting a one-on-one staff chat ───────────────────────────────────────
-- find_or_create_conversation keeps its name (web, mobile and older app builds
-- call it). A staff pair now gets a staff_direct thread; the rest is unchanged.

CREATE FUNCTION private.find_or_create_staff_direct(p_me uuid, p_other uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_me = p_other THEN
    RAISE EXCEPTION 'You cannot message yourself' USING ERRCODE = '22023';
  END IF;
  IF NOT messaging.is_active_staff(p_me) OR NOT messaging.is_active_staff(p_other) THEN
    RAISE EXCEPTION 'Both people must be active staff' USING ERRCODE = '42501';
  END IF;

  -- Two quick taps, or both people starting at once, must land in one thread.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(LEAST(p_me, p_other)::text || GREATEST(p_me, p_other)::text, 0)
  );

  SELECT c.id INTO v_id
  FROM messaging.conversations c
  JOIN messaging.conversation_participants a ON a.conversation_id = c.id AND a.user_id = p_me
  JOIN messaging.conversation_participants b ON b.conversation_id = c.id AND b.user_id = p_other
  WHERE c.kind = 'staff_direct'
  ORDER BY c.created_at
  LIMIT 1;

  IF v_id IS NULL THEN
    INSERT INTO messaging.conversations (kind, owner_id) VALUES ('staff_direct', p_me) RETURNING id INTO v_id;
    INSERT INTO messaging.conversation_participants (conversation_id, user_id)
    VALUES (v_id, p_me), (v_id, p_other);
  END IF;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION private.find_or_create_staff_direct(uuid, uuid) FROM PUBLIC, anon, authenticated;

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
  household_owner uuid;
BEGIN
  IF my_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  me_staff := messaging.is_staff_user(my_id);
  other_staff := messaging.is_staff_user(other_user_id);

  IF me_staff AND other_staff THEN
    RETURN private.find_or_create_staff_direct(my_id, other_user_id);
  END IF;

  -- For a parent household <-> staff pair, only the household's shared thread qualifies,
  -- and that thread always contains the household's main account.
  IF other_staff AND NOT me_staff THEN
    household_owner := messaging.household_owner_id(my_id);
  ELSIF me_staff AND NOT other_staff THEN
    household_owner := messaging.household_owner_id(other_user_id);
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
    AND (
      household_owner IS NULL
      OR EXISTS (
        SELECT 1 FROM messaging.conversation_participants cp
        WHERE cp.conversation_id = c.id AND cp.user_id = household_owner
      )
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

  -- Parent household <-> staff threads include the whole parent household. conv_id is either
  -- new or already contains the owner, so this never widens a grantee's private thread.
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

-- ─── Staff groups ───────────────────────────────────────────────────────────

-- Who runs the group: its owner, or (if the owner left or is no longer active
-- staff) the longest-standing active member.
CREATE FUNCTION private.staff_group_owner(p_conversation_id uuid)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT cp.user_id
  FROM messaging.conversation_participants cp
  JOIN messaging.conversations c ON c.id = cp.conversation_id
  WHERE cp.conversation_id = p_conversation_id
    AND messaging.is_active_staff(cp.user_id)
  ORDER BY (cp.user_id IS NOT DISTINCT FROM c.owner_id) DESC, cp.joined_at NULLS FIRST, cp.user_id
  LIMIT 1;
$$;

-- The caller, if they may manage this group. Raises otherwise. Locks the group.
CREATE FUNCTION private.assert_manages_staff_group(p_conversation_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_me uuid := auth.uid();
BEGIN
  PERFORM 1 FROM messaging.conversations c
  WHERE c.id = p_conversation_id AND c.kind = 'staff_group' FOR UPDATE;
  -- Same error for "no such group", "not a member" and "not a manager".
  IF NOT FOUND
     OR NOT messaging.can_post_to_conversation(p_conversation_id)
     OR NOT (
       private.staff_group_owner(p_conversation_id) = v_me
       OR EXISTS (SELECT 1 FROM admin.users u WHERE u.id = v_me AND u.role = 'super_admin' AND u.is_deleted = false)
     ) THEN
    RAISE EXCEPTION 'You cannot manage this group' USING ERRCODE = '42501';
  END IF;
  RETURN v_me;
END;
$$;

REVOKE ALL ON FUNCTION private.staff_group_owner(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.assert_manages_staff_group(uuid) FROM PUBLIC, anon, authenticated;

-- p_id comes from the client so a retry after a dropped connection returns the
-- same group instead of making a second one.
CREATE FUNCTION public.create_staff_group(p_id uuid, p_name text, p_member_ids uuid[])
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_members uuid[];
  v_inserted uuid;
BEGIN
  IF NOT messaging.is_active_staff(v_me) THEN
    RAISE EXCEPTION 'Only staff can create a group' USING ERRCODE = '42501';
  END IF;
  SELECT array_agg(DISTINCT m) INTO v_members FROM unnest(p_member_ids) m WHERE m IS NOT NULL AND m <> v_me;
  IF p_id IS NULL OR COALESCE(array_length(v_members, 1), 0) < 2 THEN
    RAISE EXCEPTION 'Pick at least two other people' USING ERRCODE = '22023';
  END IF;

  INSERT INTO messaging.conversations (id, kind, name, owner_id)
  VALUES (p_id, 'staff_group', btrim(p_name), v_me)
  ON CONFLICT (id) DO NOTHING
  RETURNING id INTO v_inserted;

  IF v_inserted IS NULL THEN
    IF EXISTS (
      SELECT 1 FROM messaging.conversations c
      WHERE c.id = p_id AND c.kind = 'staff_group' AND c.owner_id = v_me
    ) THEN
      RETURN p_id;
    END IF;
    RAISE EXCEPTION 'Could not create the group' USING ERRCODE = '42501';
  END IF;

  -- guard_staff_participant refuses anyone who is not active staff.
  INSERT INTO messaging.conversation_participants (conversation_id, user_id)
  SELECT p_id, m FROM unnest(array_prepend(v_me, v_members)) m;
  RETURN p_id;
END;
$$;

CREATE FUNCTION public.rename_staff_group(p_conversation_id uuid, p_name text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  PERFORM private.assert_manages_staff_group(p_conversation_id);
  UPDATE messaging.conversations SET name = btrim(p_name) WHERE id = p_conversation_id;
END;
$$;

CREATE FUNCTION public.add_staff_group_members(p_conversation_id uuid, p_member_ids uuid[])
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  PERFORM private.assert_manages_staff_group(p_conversation_id);
  INSERT INTO messaging.conversation_participants (conversation_id, user_id)
  SELECT DISTINCT p_conversation_id, m FROM unnest(p_member_ids) m WHERE m IS NOT NULL
  ON CONFLICT DO NOTHING;
END;
$$;

CREATE FUNCTION private.drop_staff_group_member(p_conversation_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  DELETE FROM messaging.conversation_participants
  WHERE conversation_id = p_conversation_id AND user_id = p_user_id;
  -- Hand the group on, so an owner who is added back later is a normal member.
  UPDATE messaging.conversations c
  SET owner_id = private.staff_group_owner(p_conversation_id)
  WHERE c.id = p_conversation_id AND c.owner_id = p_user_id;
END;
$$;
REVOKE ALL ON FUNCTION private.drop_staff_group_member(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.remove_staff_group_member(p_conversation_id uuid, p_member_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  PERFORM private.assert_manages_staff_group(p_conversation_id);
  PERFORM private.drop_staff_group_member(p_conversation_id, p_member_id);
END;
$$;

CREATE FUNCTION public.leave_staff_group(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  PERFORM 1 FROM messaging.conversations c
  WHERE c.id = p_conversation_id AND c.kind = 'staff_group' FOR UPDATE;
  IF NOT FOUND OR NOT messaging.can_post_to_conversation(p_conversation_id) THEN
    RAISE EXCEPTION 'You are not in this group' USING ERRCODE = '42501';
  END IF;
  PERFORM private.drop_staff_group_member(p_conversation_id, auth.uid());
END;
$$;

-- NULL when the caller is not a member, or when it is not a staff chat.
CREATE FUNCTION public.get_staff_conversation_details(p_conversation_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', c.id,
    'kind', c.kind,
    'name', c.name,
    'can_manage', c.kind = 'staff_group' AND (
      o.owner = auth.uid()
      OR EXISTS (SELECT 1 FROM admin.users u WHERE u.id = auth.uid() AND u.role = 'super_admin')
    ),
    'members', (
      SELECT jsonb_agg(jsonb_build_object(
        'id', u.id,
        'full_name', u.full_name,
        'role', u.role,
        'profile_image_url', u.profile_image_url,
        'is_owner', c.kind = 'staff_group' AND u.id = o.owner
      ) ORDER BY u.full_name, u.id)
      FROM messaging.conversation_participants cp
      JOIN admin.users u ON u.id = cp.user_id
      WHERE cp.conversation_id = c.id AND messaging.is_active_staff(u.id)
    )
  )
  FROM messaging.conversations c
  CROSS JOIN LATERAL (SELECT private.staff_group_owner(c.id) AS owner) o
  WHERE c.id = p_conversation_id
    AND c.kind IN ('staff_direct', 'staff_group')
    AND messaging.can_post_to_conversation(c.id);
$$;

-- ─── Read state ─────────────────────────────────────────────────────────────

CREATE FUNCTION public.mark_conversation_read(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_kind text;
BEGIN
  IF v_me IS NULL OR NOT messaging.is_participant(p_conversation_id, v_me) THEN
    RETURN;
  END IF;
  SELECT c.kind INTO v_kind FROM messaging.conversations c WHERE c.id = p_conversation_id;
  IF v_kind = 'staff_group' THEN
    UPDATE messaging.conversation_participants
    SET last_read_at = now()
    WHERE conversation_id = p_conversation_id AND user_id = v_me;
  ELSE
    UPDATE messaging.messages
    SET read_at = now()
    WHERE conversation_id = p_conversation_id AND sender_id <> v_me AND read_at IS NULL;
  END IF;
END;
$$;

-- Unread messages for the signed-in user, across every kind of conversation.
CREATE FUNCTION public.get_unread_message_count()
RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT COALESCE(SUM(l.unread_count), 0)::bigint
  FROM private.get_conversation_list_impl(auth.uid(), true) l
  WHERE auth.uid() IS NOT NULL;
$$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.create_staff_group(uuid, text, uuid[])',
    'public.rename_staff_group(uuid, text)',
    'public.add_staff_group_members(uuid, uuid[])',
    'public.remove_staff_group_member(uuid, uuid)',
    'public.leave_staff_group(uuid)',
    'public.get_staff_conversation_details(uuid)',
    'public.mark_conversation_read(uuid)',
    'public.get_unread_message_count()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
