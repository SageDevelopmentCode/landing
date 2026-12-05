-- Revoke a dashboard access grant and remove the grantee's grant-only memberships in one
-- transaction.
--
-- revokeDashboardAccess used to mark the grant revoked first and then clean up in separate
-- calls whose errors were only logged. A failed cleanup left the grantee as a participant in
-- the owner's teacher conversations (so the send-message-notification trigger kept pushing
-- private messages to them), and a retry skipped cleanup because the grant was no longer
-- active. Here any failure raises and rolls back the revoke too, so the grant stays active and
-- the owner can retry.
--
-- Returns 'ok', 'not_found' or 'not_authorized'. Called by revokeDashboardAccess (service role).

CREATE OR REPLACE FUNCTION public.revoke_dashboard_grant(
  p_grant_id uuid,
  p_owner_id uuid
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = messaging, admin, parent_app, public
AS $$
DECLARE
  g record;
  grantee_role text;
BEGIN
  SELECT dag.owner_id, dag.grantee_id, dag.status
  INTO g
  FROM parent_app.dashboard_access_grants dag
  WHERE dag.id = p_grant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'not_found';
  END IF;

  IF g.owner_id IS DISTINCT FROM p_owner_id THEN
    RETURN 'not_authorized';
  END IF;

  UPDATE parent_app.dashboard_access_grants
  SET status = 'revoked', revoked_at = now()
  WHERE id = p_grant_id;

  IF g.status <> 'active' OR g.grantee_id IS NULL OR g.grantee_id = g.owner_id THEN
    RETURN 'ok';
  END IF;

  -- The grant is revoked in this transaction, so the helper's "still active" guard passes.
  PERFORM public.remove_grantee_from_owner_conversations(g.owner_id, g.grantee_id);

  -- Channel memberships the grantee only had through the grant: a parent with no enrolled
  -- child of their own and no other active grant loses the default channels and the owner's
  -- channels, except channels they created. Staff and enrolled parents keep everything.
  SELECT u.role INTO grantee_role FROM admin.users u WHERE u.id = g.grantee_id;
  IF grantee_role IS NOT NULL AND grantee_role <> 'parent' THEN
    RETURN 'ok';
  END IF;

  IF EXISTS (
    SELECT 1 FROM parent_app.applications a
    WHERE a.user_id = g.grantee_id AND a.status = 'enrolled'
  ) OR EXISTS (
    SELECT 1 FROM parent_app.dashboard_access_grants dag
    WHERE dag.grantee_id = g.grantee_id AND dag.status = 'active'
  ) THEN
    RETURN 'ok';
  END IF;

  DELETE FROM messaging.channel_members cm
  WHERE cm.user_id = g.grantee_id
    AND cm.channel_id IN (
      SELECT ch.id FROM messaging.channels ch WHERE ch.is_default = true
      UNION
      SELECT om.channel_id FROM messaging.channel_members om WHERE om.user_id = g.owner_id
    )
    AND cm.channel_id NOT IN (
      SELECT ch.id FROM messaging.channels ch WHERE ch.created_by = g.grantee_id
    );

  RETURN 'ok';
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_dashboard_grant(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_dashboard_grant(uuid, uuid) TO service_role;
