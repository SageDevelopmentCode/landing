-- Keep a grantee's private staff threads private.
--
-- 20261205131000 made find_or_create_conversation household-aware: it reuses any direct thread
-- whose participants all belong to the two households, and a parent household <-> staff thread
-- then gets the whole parent household added. A grantee's own one-on-one thread with a staff
-- member (kept on purpose by that migration when it has messages) passed that lookup, so the
-- owner and the other linked accounts could be added to it and read its earlier messages.
--
-- Shared household threads always contain the household's main account (the owner): new ones
-- are created with the whole household, and grantees are only ever added to threads the owner
-- is already in. A grantee's private thread never contains the owner. So for a parent <-> staff
-- pair the lookup now only accepts threads that contain the parent side's owner; a private
-- grantee thread never matches, a new shared thread is created instead, and the private thread
-- stays exactly as it was.

-- ─── Helper: the main account of a user's household ─────────────────────────
-- The owner of the user's most recently accepted active grant, or the user themself.

CREATE OR REPLACE FUNCTION messaging.household_owner_id(p_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = messaging, parent_app, public
AS $$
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
  );
$$;

REVOKE ALL ON FUNCTION messaging.household_owner_id(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION messaging.household_owner_id(uuid) TO service_role;

-- Same result as before; the owner rule now lives in household_owner_id.
CREATE OR REPLACE FUNCTION messaging.household_member_ids(p_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = messaging, parent_app, public
AS $$
  WITH owner AS (
    SELECT messaging.household_owner_id(p_user_id) AS id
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

-- ─── find_or_create_conversation: never reuse a grantee's private staff thread ──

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

GRANT EXECUTE ON FUNCTION public.find_or_create_conversation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_or_create_conversation(uuid) TO service_role;
