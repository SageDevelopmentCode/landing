-- Stop signed-in users from adding rows to messaging.conversation_participants.
--
-- 20261212162520_fix_messages_rls made reading and posting messages depend on
-- participant rows, but users could still write those rows themselves:
--   "authenticated_can_insert_participants"  WITH CHECK (true)
--   "participant can insert self"            WITH CHECK (user_id = auth.uid())
-- plus INSERT granted to authenticated. A household member removed by
-- remove_grantee_from_owner_conversations (or anyone who learned a
-- conversation id) could insert their own row again and then read and post
-- in that thread.
--
-- Every legitimate writer bypasses RLS and needs neither the policies nor the
-- grant:
--   service role : web createConversation (app/parent/messages/actions.ts),
--                  e2e setup.
--   SECURITY DEFINER functions owned by postgres (the table owner):
--                  public.find_or_create_conversation,
--                  private.find_or_create_household_teacher_conversation_impl,
--                  public.add_grantee_to_owner_conversations,
--                  messaging.find_or_create_conversation.
-- The mobile app and the edge functions only read the table.

DROP POLICY IF EXISTS "authenticated_can_insert_participants" ON messaging.conversation_participants;
DROP POLICY IF EXISTS "participant can insert self" ON messaging.conversation_participants;

REVOKE INSERT ON messaging.conversation_participants FROM PUBLIC, anon, authenticated;
