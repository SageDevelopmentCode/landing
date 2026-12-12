-- Fix the always-true RLS policies on messaging.messages.
--
-- "participant can read messages" (SELECT) and "participant can insert
-- messages" (INSERT) checked
--     cp.conversation_id = cp.conversation_id AND cp.user_id = auth.uid()
-- which compares the column to itself, so any signed-in user who was in at
-- least one conversation could read every direct message and post into any
-- conversation through the REST API.
--
-- New rules (the same as the web server actions' callerCanAccessConversation):
--   read : a participant; an active dashboard grantee of a participating
--          parent (linked accounts see the main account's threads); a super
--          admin (read-only "view as parent").
--   post : a participant or an active grantee of a participating parent,
--          sending as themself.
-- A grantee's own private thread does not contain the owner, so the owner
-- still cannot read it.

-- Helpers. They only look at auth.uid(), so a caller can only learn about
-- their own access. In schema messaging (not private) because RLS policies
-- run with the querying role's privileges.
CREATE OR REPLACE FUNCTION messaging.can_post_to_conversation(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
     AND EXISTS (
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
     );
$$;

CREATE OR REPLACE FUNCTION messaging.can_read_conversation(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT messaging.can_post_to_conversation(p_conversation_id)
      OR EXISTS (
        SELECT 1
        FROM admin.users u
        WHERE u.id = auth.uid()
          AND u.role = 'super_admin'
          AND u.is_deleted = false
      );
$$;

REVOKE EXECUTE ON FUNCTION messaging.can_post_to_conversation(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION messaging.can_read_conversation(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION messaging.can_post_to_conversation(uuid) TO authenticated, service_role;
GRANT  EXECUTE ON FUNCTION messaging.can_read_conversation(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "participant can read messages" ON messaging.messages;
CREATE POLICY "participant can read messages"
  ON messaging.messages
  FOR SELECT
  TO authenticated
  USING (messaging.can_read_conversation(conversation_id));

DROP POLICY IF EXISTS "participant can insert messages" ON messaging.messages;
CREATE POLICY "participant can insert messages"
  ON messaging.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND messaging.can_post_to_conversation(conversation_id)
  );
