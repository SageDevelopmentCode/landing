-- Tests for 20261212193156_lock_participant_inserts.sql
--
-- One DO block that always ends with RAISE EXCEPTION, so everything it does
-- (the setup, the migration, test writes) is rolled back; results come back
-- in the exception message. Each probe runs its steps in order as a role with
-- request.jwt.claims set, like PostgREST requests, once BEFORE and once AFTER
-- the block marked @@MIGRATION@@ (paste the migration there to test it before
-- applying; leave it empty to check the live state). A probe's result is the
-- first error, or the last step's value.
--
-- Setup: the grantee's access to parent A's dashboard is revoked and
-- remove_grantee_from_owner_conversations takes them out of A's threads, as
-- revokeDashboardAccess does. The probes then try to get back in.
--
-- The run fails before any probe if that removal did not drop the grantee
-- from a real shared thread. A null conversation id would make the read
-- return zero rows and the rejoin insert fail on its own, so those checks
-- could pass without the insert restriction.
--
-- expect: ERR (must fail), OK (must succeed), EQ (after must equal the value).

DO $outer$
DECLARE
  c_parent_a  constant uuid := '893f483e-2724-428f-a2f9-4333831501c7';
  c_grantee   constant uuid := '95892630-582e-45ec-90ac-30a72502338b';
  c_parent_b  constant uuid := '635a0ec3-8b78-4712-b8f6-c6651f84ee61';
  c_teacher   constant uuid := '8206b26e-7096-446d-b6b7-3cfd916c5d7e';
  v_mig text := $mig$
-- @@MIGRATION@@
$mig$;
  v_shared uuid[];       -- threads the grantee shared with parent A
  v_removed int;
  v_a_conv uuid;         -- one of them the grantee was removed from
  v_b_target uuid;       -- a thread neither parent B nor parent A is in
  p record;
  v_res jsonb := '[]'::jsonb;
  v_fail int := 0;
  v_pass boolean;
BEGIN
  EXECUTE $f$
    CREATE FUNCTION pg_temp.probe_steps(p_role text, p_sub uuid, p_steps text[])
    RETURNS text LANGUAGE plpgsql AS $p$
    DECLARE r text; s text;
    BEGIN
      PERFORM set_config('request.jwt.claims',
        jsonb_strip_nulls(jsonb_build_object('role', p_role, 'sub', p_sub))::text, true);
      EXECUTE format('SET LOCAL ROLE %I', p_role);
      BEGIN
        FOREACH s IN ARRAY p_steps LOOP
          EXECUTE s INTO r;
        END LOOP;
        r := 'OK ' || coalesce(r, 'null');
        RAISE EXCEPTION USING ERRCODE = 'PT999';  -- undo any write
      EXCEPTION
        WHEN SQLSTATE 'PT999' THEN NULL;
        WHEN OTHERS THEN r := 'ERR ' || SQLSTATE || ' ' || SQLERRM;
      END;
      RESET ROLE;
      PERFORM set_config('request.jwt.claims', '', true);
      RETURN r;
    END $p$;
  $f$;

  -- Remove the grantee from parent A's household, as revokeDashboardAccess does.
  SELECT array_agg(c.id) INTO v_shared FROM messaging.conversations c
  WHERE EXISTS (SELECT 1 FROM messaging.conversation_participants x WHERE x.conversation_id = c.id AND x.user_id = c_parent_a)
    AND EXISTS (SELECT 1 FROM messaging.conversation_participants x WHERE x.conversation_id = c.id AND x.user_id = c_grantee);

  UPDATE parent_app.dashboard_access_grants SET status = 'revoked'
  WHERE owner_id = c_parent_a AND grantee_id = c_grantee;
  v_removed := public.remove_grantee_from_owner_conversations(c_parent_a, c_grantee);

  SELECT c.id INTO v_a_conv FROM messaging.conversations c
  WHERE c.id = ANY (v_shared)
    AND NOT EXISTS (SELECT 1 FROM messaging.conversation_participants x WHERE x.conversation_id = c.id AND x.user_id = c_grantee)
  ORDER BY EXISTS (SELECT 1 FROM messaging.messages m WHERE m.conversation_id = c.id) DESC
  LIMIT 1;

  -- A null id reads as zero rows and the rejoin insert fails on the null key,
  -- which matches the expected answers without testing the insert restriction.
  IF v_a_conv IS NULL OR coalesce(v_removed, 0) < 1 THEN
    RAISE EXCEPTION 'ROLLED BACK. fixture missing: shared=% removed=% a_conv=% — removed-user checks need a thread remove_grantee_from_owner_conversations actually dropped',
      coalesce(array_length(v_shared, 1), 0), v_removed, v_a_conv;
  END IF;

  SELECT c.id INTO v_b_target FROM messaging.conversations c
  WHERE NOT EXISTS (
    SELECT 1 FROM messaging.conversation_participants cp
    WHERE cp.conversation_id = c.id AND cp.user_id IN (c_parent_a, c_parent_b))
  LIMIT 1;

  CREATE TEMP TABLE probes (
    ord serial, name text, role text, sub uuid, steps text[], expect text, expect_value text,
    before text, after text
  ) ON COMMIT DROP;

  INSERT INTO probes (name, role, sub, steps, expect, expect_value) VALUES
  ('removed grantee: read without rejoining', 'authenticated', c_grantee, ARRAY[
     format('select count(*)::text from messaging.messages where conversation_id = %L', v_a_conv)],
     'EQ', 'OK 0'),
  ('removed grantee: rejoin, then read', 'authenticated', c_grantee, ARRAY[
     format('insert into messaging.conversation_participants (conversation_id, user_id) values (%L, %L) returning ''rejoined''', v_a_conv, c_grantee),
     format('select count(*)::text from messaging.messages where conversation_id = %L', v_a_conv)],
     'ERR', NULL),
  ('removed grantee: rejoin, then post', 'authenticated', c_grantee, ARRAY[
     format('insert into messaging.conversation_participants (conversation_id, user_id) values (%L, %L) returning ''rejoined''', v_a_conv, c_grantee),
     format('insert into messaging.messages (conversation_id, sender_id, body) values (%L, %L, %L) returning ''posted''', v_a_conv, c_grantee, 'rls-test')],
     'ERR', NULL),
  ('B: add self to another family''s thread', 'authenticated', c_parent_b, ARRAY[
     format('insert into messaging.conversation_participants (conversation_id, user_id) values (%L, %L) returning ''joined''', v_b_target, c_parent_b)],
     'ERR', NULL),
  ('B: add parent A to a thread', 'authenticated', c_parent_b, ARRAY[
     format('insert into messaging.conversation_participants (conversation_id, user_id) values (%L, %L) returning ''added''', v_b_target, c_parent_a)],
     'ERR', NULL),
  ('anon: add a participant', 'anon', NULL, ARRAY[
     format('insert into messaging.conversation_participants (conversation_id, user_id) values (%L, %L) returning ''added''', v_b_target, c_parent_b)],
     'ERR', NULL),
  ('A: compose via find_or_create_conversation(teacher)  [RPC still works]', 'authenticated', c_parent_a, ARRAY[
     format('select (public.find_or_create_conversation(%L) is not null)::text', c_teacher)],
     'EQ', 'OK true'),
  ('service role: insert a participant row', 'service_role', NULL, ARRAY[
     format('insert into messaging.conversation_participants (conversation_id, user_id) values (%L, %L) returning ''inserted''', v_b_target, c_parent_b)],
     'OK', NULL);

  FOR p IN SELECT * FROM probes ORDER BY ord LOOP
    UPDATE probes SET before = pg_temp.probe_steps(p.role, p.sub, p.steps) WHERE ord = p.ord;
  END LOOP;

  IF length(btrim(v_mig, E' \n\t')) > length('-- @@MIGRATION@@') THEN
    EXECUTE v_mig;
  END IF;

  FOR p IN SELECT * FROM probes ORDER BY ord LOOP
    UPDATE probes SET after = pg_temp.probe_steps(p.role, p.sub, p.steps) WHERE ord = p.ord;
  END LOOP;

  FOR p IN SELECT * FROM probes ORDER BY ord LOOP
    v_pass := CASE p.expect
      WHEN 'ERR' THEN p.after LIKE 'ERR%'
      WHEN 'OK'  THEN p.after LIKE 'OK%'
      WHEN 'EQ'  THEN p.after = p.expect_value
    END;
    IF v_pass IS NOT TRUE THEN v_fail := v_fail + 1; END IF;
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'probe', p.name, 'pass', v_pass, 'expect', coalesce(p.expect_value, p.expect),
      'before', left(p.before, 80), 'after', left(p.after, 80)));
  END LOOP;

  RAISE EXCEPTION 'ROLLED BACK. shared=% removed=% a_conv=% b_target=% failures=% results=%',
    coalesce(array_length(v_shared, 1), 0), v_removed, v_a_conv IS NOT NULL, v_b_target IS NOT NULL,
    v_fail, v_res;
END
$outer$;
