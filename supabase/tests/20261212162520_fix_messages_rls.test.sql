-- Tests for 20261212162520_fix_messages_rls.sql
--
-- One DO block that always ends with RAISE EXCEPTION, so everything it does
-- (the migration, test inserts) is rolled back; results come back in the
-- exception message. Each probe reads or writes messaging.messages as a role
-- with request.jwt.claims set, like a PostgREST request, once BEFORE and once
-- AFTER the block marked @@MIGRATION@@ (paste the migration there to test it
-- before applying; leave it empty to check the live state).
--
-- Expected visible-message counts are computed as postgres from the intended
-- rule (participant, or active grantee of a participating parent; super
-- admins see everything), so the test checks RLS against that rule.
--
-- expect: ERR (call must fail), ZERO_OR_ERR, OK (must succeed), EQ (after
-- must equal the computed value).

DO $outer$
DECLARE
  c_parent_a  constant uuid := '893f483e-2724-428f-a2f9-4333831501c7';
  c_grantee   constant uuid := '95892630-582e-45ec-90ac-30a72502338b';
  c_parent_b  constant uuid := '635a0ec3-8b78-4712-b8f6-c6651f84ee61';
  c_teacher   constant uuid := '8206b26e-7096-446d-b6b7-3cfd916c5d7e';
  c_admin     constant uuid := '6db16988-f41e-4249-b3fa-7b6720d11ac0';
  v_mig text := $mig$
-- @@MIGRATION@@
$mig$;
  v_total bigint;
  v_a_conv uuid;          -- a thread parent A (and the grantee) are in
  v_b_target uuid;        -- a thread parent B has no business in
  v_grantee_private uuid; -- a thread the grantee is in and parent A is not
  p record;
  v_res jsonb := '[]'::jsonb;
  v_fail int := 0;
  v_pass boolean;
BEGIN
  EXECUTE $f$
    CREATE FUNCTION pg_temp.probe(p_role text, p_sub uuid, p_sql text)
    RETURNS text LANGUAGE plpgsql AS $p$
    DECLARE r text;
    BEGIN
      PERFORM set_config('request.jwt.claims',
        jsonb_strip_nulls(jsonb_build_object('role', p_role, 'sub', p_sub))::text, true);
      EXECUTE format('SET LOCAL ROLE %I', p_role);
      BEGIN
        EXECUTE p_sql INTO r;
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

  -- Intended rule, computed without RLS.
  EXECUTE $f$
    CREATE FUNCTION pg_temp.expected_visible(p_uid uuid) RETURNS bigint LANGUAGE sql AS $e$
      SELECT count(*) FROM messaging.messages m
      WHERE EXISTS (
        SELECT 1 FROM messaging.conversation_participants cp
        WHERE cp.conversation_id = m.conversation_id
          AND (cp.user_id = p_uid OR EXISTS (
            SELECT 1 FROM parent_app.dashboard_access_grants g
            WHERE g.owner_id = cp.user_id AND g.grantee_id = p_uid AND g.status = 'active')))
    $e$;
  $f$;

  SELECT count(*) INTO v_total FROM messaging.messages;

  SELECT c.id INTO v_a_conv FROM messaging.conversations c
  WHERE EXISTS (SELECT 1 FROM messaging.conversation_participants x WHERE x.conversation_id = c.id AND x.user_id = c_parent_a)
    AND EXISTS (SELECT 1 FROM messaging.conversation_participants x WHERE x.conversation_id = c.id AND x.user_id = c_grantee)
  LIMIT 1;

  SELECT c.id INTO v_b_target FROM messaging.conversations c
  WHERE EXISTS (SELECT 1 FROM messaging.messages m WHERE m.conversation_id = c.id)
    AND NOT EXISTS (
      SELECT 1 FROM messaging.conversation_participants cp
      WHERE cp.conversation_id = c.id
        AND (cp.user_id = c_parent_b OR EXISTS (
          SELECT 1 FROM parent_app.dashboard_access_grants g
          WHERE g.owner_id = cp.user_id AND g.grantee_id = c_parent_b AND g.status = 'active')))
  LIMIT 1;

  SELECT c.id INTO v_grantee_private FROM messaging.conversations c
  WHERE EXISTS (SELECT 1 FROM messaging.messages m WHERE m.conversation_id = c.id)
    AND EXISTS (SELECT 1 FROM messaging.conversation_participants x WHERE x.conversation_id = c.id AND x.user_id = c_grantee)
    AND NOT EXISTS (SELECT 1 FROM messaging.conversation_participants x WHERE x.conversation_id = c.id AND x.user_id = c_parent_a)
  LIMIT 1;

  CREATE TEMP TABLE probes (
    ord serial, name text, role text, sub uuid, q text, expect text, expect_value text,
    before text, after text
  ) ON COMMIT DROP;

  INSERT INTO probes (name, role, sub, q, expect, expect_value) VALUES
  ('anon: count all messages', 'anon', NULL,
     'select count(*)::text from messaging.messages', 'ZERO_OR_ERR', NULL),
  ('B: count visible messages', 'authenticated', c_parent_b,
     'select count(*)::text from messaging.messages', 'EQ', 'OK ' || pg_temp.expected_visible(c_parent_b)),
  ('B: read another family''s thread', 'authenticated', c_parent_b,
     format('select count(*)::text from messaging.messages where conversation_id = %L', v_b_target), 'EQ', 'OK 0'),
  ('B: post into another family''s thread', 'authenticated', c_parent_b,
     format('insert into messaging.messages (conversation_id, sender_id, body) values (%L, %L, %L) returning id::text', v_b_target, c_parent_b, 'rls-test'), 'ERR', NULL),
  ('B: post as parent A into A''s thread', 'authenticated', c_parent_b,
     format('insert into messaging.messages (conversation_id, sender_id, body) values (%L, %L, %L) returning id::text', v_a_conv, c_parent_a, 'rls-test'), 'ERR', NULL),
  ('A: count visible messages  [own threads]', 'authenticated', c_parent_a,
     'select count(*)::text from messaging.messages', 'EQ', 'OK ' || pg_temp.expected_visible(c_parent_a)),
  ('A: post into own thread', 'authenticated', c_parent_a,
     format('insert into messaging.messages (conversation_id, sender_id, body) values (%L, %L, %L) returning ''inserted''', v_a_conv, c_parent_a, 'rls-test'), 'OK', NULL),
  ('A: cannot read grantee''s private thread', 'authenticated', c_parent_a,
     format('select count(*)::text from messaging.messages where conversation_id = %L', v_grantee_private), 'EQ', 'OK 0'),
  ('grantee: count visible messages  [own + main account''s]', 'authenticated', c_grantee,
     'select count(*)::text from messaging.messages', 'EQ', 'OK ' || pg_temp.expected_visible(c_grantee)),
  ('grantee: post into shared household thread', 'authenticated', c_grantee,
     format('insert into messaging.messages (conversation_id, sender_id, body) values (%L, %L, %L) returning ''inserted''', v_a_conv, c_grantee, 'rls-test'), 'OK', NULL),
  ('teacher: count visible messages', 'authenticated', c_teacher,
     'select count(*)::text from messaging.messages', 'EQ', 'OK ' || pg_temp.expected_visible(c_teacher)),
  ('super admin: count all messages  [view as parent]', 'authenticated', c_admin,
     'select count(*)::text from messaging.messages', 'EQ', 'OK ' || v_total),
  ('service role: count all messages', 'service_role', NULL,
     'select count(*)::text from messaging.messages', 'EQ', 'OK ' || v_total);

  FOR p IN SELECT * FROM probes ORDER BY ord LOOP
    UPDATE probes SET before = pg_temp.probe(p.role, p.sub, p.q) WHERE ord = p.ord;
  END LOOP;

  IF length(btrim(v_mig, E' \n\t')) > length('-- @@MIGRATION@@') THEN
    EXECUTE v_mig;
  END IF;

  FOR p IN SELECT * FROM probes ORDER BY ord LOOP
    UPDATE probes SET after = pg_temp.probe(p.role, p.sub, p.q) WHERE ord = p.ord;
  END LOOP;

  FOR p IN SELECT * FROM probes ORDER BY ord LOOP
    v_pass := CASE p.expect
      WHEN 'ERR'         THEN p.after LIKE 'ERR%'
      WHEN 'ZERO_OR_ERR' THEN p.after = 'OK 0' OR p.after LIKE 'ERR%'
      WHEN 'OK'          THEN p.after LIKE 'OK%'
      WHEN 'EQ'          THEN p.after = p.expect_value
    END;
    IF v_pass IS NOT TRUE THEN v_fail := v_fail + 1; END IF;
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'probe', p.name, 'pass', v_pass, 'expect', coalesce(p.expect_value, p.expect),
      'before', left(p.before, 80), 'after', left(p.after, 80)));
  END LOOP;

  RAISE EXCEPTION 'ROLLED BACK. total=% a_conv=% b_target=% grantee_private=% failures=% results=%',
    v_total, v_a_conv IS NOT NULL, v_b_target IS NOT NULL, v_grantee_private IS NOT NULL, v_fail, v_res;
END
$outer$;
