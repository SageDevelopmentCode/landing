-- Tests for 20261212160440_lock_down_secdef_rpcs.sql
--
-- Everything runs inside ONE DO block that always ends with RAISE EXCEPTION,
-- so every change it makes (the migration itself, conversations created by
-- find_or_create_household_teacher_conversation, temp objects) is rolled
-- back. The results come back as the exception message (JSON).
--
-- Each probe runs as a role (anon / authenticated / service_role) with
-- request.jwt.claims set, like a PostgREST request, once BEFORE and once
-- AFTER the block marked @@MIGRATION@@. With the marker empty (migration
-- already applied) both phases show the current behaviour. To test the
-- migration before applying it, paste its contents between $mig$ ... $mig$.
--
-- expect:
--   ERR   after-phase call must fail
--   ZERO  after-phase call must succeed and return 0 rows
--   OK    after-phase call must succeed
--   SAME  after-phase call must succeed with the same result as before
--
-- The user ids are real Sage Field rows (prod project vonuwpzepwrbdlectspd):
--   parent A 893f483e-…  (has a student, teachers, DMs; owner of a grant)
--   grantee  95892630-…  (active dashboard grantee of parent A)
--   parent B 635a0ec3-…  (unrelated family, the "attacker")
--   teacher  8206b26e-…, super admin 6db16988-…

DO $outer$
DECLARE
  c_parent_a  constant uuid := '893f483e-2724-428f-a2f9-4333831501c7';
  c_grantee   constant uuid := '95892630-582e-45ec-90ac-30a72502338b';
  c_parent_b  constant uuid := '635a0ec3-8b78-4712-b8f6-c6651f84ee61';
  c_student_a constant uuid := '64824959-cb16-473f-8f02-a6ab72604369';
  c_student_b constant uuid := '23c9854d-3d14-4639-83a5-4b99536d2d50';
  c_teacher   constant uuid := '8206b26e-7096-446d-b6b7-3cfd916c5d7e';
  c_admin     constant uuid := '6db16988-f41e-4249-b3fa-7b6720d11ac0';
  c_channel   constant uuid := '0538311f-c583-4239-b359-24aa1ebe4bec';
  v_mig text := $mig$
-- @@MIGRATION@@
$mig$;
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
      -- The sub-block always ends in an exception, so whatever the probe
      -- wrote (e.g. a new conversation) is undone and probes stay independent.
      BEGIN
        EXECUTE p_sql INTO r;
        r := 'OK ' || coalesce(r, 'null');
        RAISE EXCEPTION USING ERRCODE = 'PT999';
      EXCEPTION
        WHEN SQLSTATE 'PT999' THEN NULL;
        WHEN OTHERS THEN r := 'ERR ' || SQLSTATE || ' ' || SQLERRM;
      END;
      RESET ROLE;
      PERFORM set_config('request.jwt.claims', '', true);
      RETURN r;
    END $p$;
  $f$;

  CREATE TEMP TABLE probes (
    ord serial, name text, role text, sub uuid, q text, expect text,
    before text, after text
  ) ON COMMIT DROP;

  INSERT INTO probes (name, role, sub, q, expect) VALUES
  -- anon: every audited function
  ('anon get_dashboard_snapshot', 'anon', NULL,
     'select length(public.get_dashboard_snapshot()::text)::text', 'ERR'),
  ('anon get_user_names', 'anon', NULL,
     format('select count(*)::text from public.get_user_names(array[%L,%L]::uuid[])', c_parent_a, c_parent_b), 'ERR'),
  ('anon get_conversation_list(A)', 'anon', NULL,
     format('select count(*)::text from public.get_conversation_list(%L)', c_parent_a), 'ERR'),
  ('anon get_conversations_with_meta(A)', 'anon', NULL,
     format('select count(*)::text from public.get_conversations_with_meta(%L)', c_parent_a), 'ERR'),
  ('anon get_channels_with_meta(A)', 'anon', NULL,
     format('select count(*)::text from public.get_channels_with_meta(%L)', c_parent_a), 'ERR'),
  ('anon get_channel_members', 'anon', NULL,
     format('select json_array_length(public.get_channel_members(%L))::text', c_channel), 'ERR'),
  ('anon get_all_teacher_assignments', 'anon', NULL,
     'select count(*)::text from public.get_all_teacher_assignments()', 'ERR'),
  ('anon get_last_community_channel_digest_sent', 'anon', NULL,
     format('select count(*)::text from public.get_last_community_channel_digest_sent(array[%L]::uuid[])', c_parent_a), 'ERR'),
  ('anon teachers.get_teacher_ids_for_parent(A)', 'anon', NULL,
     format('select count(*)::text from teachers.get_teacher_ids_for_parent(%L)', c_parent_a), 'ERR'),
  ('anon teachers.get_classmate_ids_for_parent(A)', 'anon', NULL,
     format('select count(*)::text from teachers.get_classmate_ids_for_parent(%L)', c_parent_a), 'ERR'),
  ('anon find_or_create (spoof teacher as caller)', 'anon', NULL,
     format('select (public.find_or_create_household_teacher_conversation(%L,%L,%L) is not null)::text', c_student_a, c_teacher, c_teacher), 'ERR'),
  ('anon rpc_home_screen_data', 'anon', NULL,
     format('select (public.rpc_home_screen_data(%L,%L) is not null)::text', c_parent_a, c_parent_a), 'ERR'),

  -- parent B (signed in, unrelated family) going after parent A's data
  ('B get_conversation_list(A)', 'authenticated', c_parent_b,
     format('select count(*)::text from public.get_conversation_list(%L)', c_parent_a), 'ERR'),
  ('B get_conversations_with_meta(A)', 'authenticated', c_parent_b,
     format('select count(*)::text from public.get_conversations_with_meta(%L)', c_parent_a), 'ERR'),
  ('B get_channels_with_meta(A)', 'authenticated', c_parent_b,
     format('select count(*)::text from public.get_channels_with_meta(%L)', c_parent_a), 'ERR'),
  ('B get_dashboard_snapshot', 'authenticated', c_parent_b,
     'select length(public.get_dashboard_snapshot()::text)::text', 'ERR'),
  ('B get_user_names', 'authenticated', c_parent_b,
     format('select count(*)::text from public.get_user_names(array[%L]::uuid[])', c_parent_a), 'ERR'),
  ('B get_last_community_channel_digest_sent', 'authenticated', c_parent_b,
     format('select count(*)::text from public.get_last_community_channel_digest_sent(array[%L]::uuid[])', c_parent_a), 'ERR'),
  ('B get_all_teacher_assignments', 'authenticated', c_parent_b,
     'select count(*)::text from public.get_all_teacher_assignments()', 'ERR'),
  ('B teachers.get_teacher_ids_for_parent(A)', 'authenticated', c_parent_b,
     format('select count(*)::text from teachers.get_teacher_ids_for_parent(%L)', c_parent_a), 'ZERO'),
  ('B teachers.get_classmate_ids_for_parent(A)', 'authenticated', c_parent_b,
     format('select count(*)::text from teachers.get_classmate_ids_for_parent(%L)', c_parent_a), 'ZERO'),
  ('B find_or_create: join A''s thread as "teacher", spoofing caller', 'authenticated', c_parent_b,
     format('select (public.find_or_create_household_teacher_conversation(%L,%L,%L) is not null)::text', c_student_a, c_parent_b, c_teacher), 'ERR'),
  ('B find_or_create: own child, non-staff p_teacher_id', 'authenticated', c_parent_b,
     format('select (public.find_or_create_household_teacher_conversation(%L,%L,%L) is not null)::text', c_student_b, c_parent_a, c_parent_b), 'ERR'),

  -- real callers keep working
  ('A get_conversation_list(A)  [mobile inbox]', 'authenticated', c_parent_a,
     format('select count(*)::text from public.get_conversation_list(%L)', c_parent_a), 'SAME'),
  ('grantee get_conversation_list(A)  [mobile, grantee view]', 'authenticated', c_grantee,
     format('select count(*)::text from public.get_conversation_list(%L)', c_parent_a), 'SAME'),
  ('super admin get_conversation_list(A)  [mobile impersonation]', 'authenticated', c_admin,
     format('select count(*)::text from public.get_conversation_list(%L)', c_parent_a), 'SAME'),
  ('teacher get_conversation_list(self)  [staff inbox]', 'authenticated', c_teacher,
     format('select count(*)::text from public.get_conversation_list(%L)', c_teacher), 'SAME'),
  ('teacher get_all_teacher_assignments  [staff students]', 'authenticated', c_teacher,
     'select count(*)::text from public.get_all_teacher_assignments()', 'SAME'),
  ('super admin get_all_teacher_assignments', 'authenticated', c_admin,
     'select count(*)::text from public.get_all_teacher_assignments()', 'SAME'),
  ('B get_channel_members  [mobile channels]', 'authenticated', c_parent_b,
     format('select json_array_length(public.get_channel_members(%L))::text', c_channel), 'SAME'),
  ('A teachers.get_teacher_ids_for_parent(self)', 'authenticated', c_parent_a,
     format('select count(*)::text from teachers.get_teacher_ids_for_parent(%L)', c_parent_a), 'SAME'),
  ('A RLS: teachers.teacher_students visible rows', 'authenticated', c_parent_a,
     'select count(*)::text from teachers.teacher_students', 'SAME'),
  ('A RLS: admin.students visible rows (classmates)', 'authenticated', c_parent_a,
     'select count(*)::text from admin.students', 'SAME'),
  ('A rpc_home_screen_data(A,A)  [mobile home]', 'authenticated', c_parent_a,
     format('select (public.rpc_home_screen_data(%L,%L) is not null)::text', c_parent_a, c_parent_a), 'SAME'),
  ('A find_or_create(own child, teacher, A)  [mobile children]', 'authenticated', c_parent_a,
     format('select (public.find_or_create_household_teacher_conversation(%L,%L,%L) is not null)::text', c_student_a, c_teacher, c_parent_a), 'OK'),
  ('grantee find_or_create(A''s child, teacher, grantee)', 'authenticated', c_grantee,
     format('select (public.find_or_create_household_teacher_conversation(%L,%L,%L) is not null)::text', c_student_a, c_teacher, c_grantee), 'OK'),
  ('teacher find_or_create(B''s child, teacher, teacher)  [staff]', 'authenticated', c_teacher,
     format('select (public.find_or_create_household_teacher_conversation(%L,%L,%L) is not null)::text', c_student_b, c_teacher, c_teacher), 'OK'),

  -- service role (web admin client, digest job)
  ('service get_dashboard_snapshot  [web admin]', 'service_role', NULL,
     'select (length(public.get_dashboard_snapshot()::text) > 0)::text', 'SAME'),
  ('service get_conversations_with_meta(A)  [web messages]', 'service_role', NULL,
     format('select count(*)::text from public.get_conversations_with_meta(%L)', c_parent_a), 'SAME'),
  ('service get_conversation_list(A)', 'service_role', NULL,
     format('select count(*)::text from public.get_conversation_list(%L)', c_parent_a), 'SAME'),
  ('service get_channels_with_meta(A)  [web + digest]', 'service_role', NULL,
     format('select count(*)::text from public.get_channels_with_meta(%L)', c_parent_a), 'SAME'),
  ('service get_channel_members  [web]', 'service_role', NULL,
     format('select json_array_length(public.get_channel_members(%L))::text', c_channel), 'SAME'),
  ('service get_last_community_channel_digest_sent  [digest]', 'service_role', NULL,
     format('select count(*)::text from public.get_last_community_channel_digest_sent(array[%L,%L]::uuid[])', c_parent_a, c_parent_b), 'SAME'),
  ('service get_user_names', 'service_role', NULL,
     format('select count(*)::text from public.get_user_names(array[%L,%L]::uuid[])', c_parent_a, c_parent_b), 'SAME'),
  ('service find_or_create(A child, teacher, caller A)  [web parent]', 'service_role', NULL,
     format('select (public.find_or_create_household_teacher_conversation(%L,%L,%L) is not null)::text', c_student_a, c_teacher, c_parent_a), 'OK'),
  ('service find_or_create(A child, teacher, caller B) still refused', 'service_role', NULL,
     format('select (public.find_or_create_household_teacher_conversation(%L,%L,%L) is not null)::text', c_student_a, c_teacher, c_parent_b), 'ERR');

  -- BEFORE
  FOR p IN SELECT * FROM probes ORDER BY ord LOOP
    UPDATE probes SET before = pg_temp.probe(p.role, p.sub, p.q) WHERE ord = p.ord;
  END LOOP;

  IF length(btrim(v_mig, E' \n\t')) > length('-- @@MIGRATION@@') THEN
    EXECUTE v_mig;
  END IF;

  -- AFTER
  FOR p IN SELECT * FROM probes ORDER BY ord LOOP
    UPDATE probes SET after = pg_temp.probe(p.role, p.sub, p.q) WHERE ord = p.ord;
  END LOOP;

  FOR p IN SELECT * FROM probes ORDER BY ord LOOP
    v_pass := CASE p.expect
      WHEN 'ERR'  THEN p.after LIKE 'ERR%'
      WHEN 'ZERO' THEN p.after = 'OK 0'
      WHEN 'OK'   THEN p.after LIKE 'OK%'
      WHEN 'SAME' THEN p.after LIKE 'OK%' AND p.after = p.before
    END;
    IF NOT v_pass THEN v_fail := v_fail + 1; END IF;
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'probe', p.name, 'expect', p.expect, 'pass', v_pass,
      'before', left(p.before, 90), 'after', left(p.after, 90)));
  END LOOP;

  RAISE EXCEPTION 'ROLLED BACK. failures=% results=%', v_fail, v_res;
END
$outer$;
