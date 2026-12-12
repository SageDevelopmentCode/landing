-- Tests for 20261212161853_lock_down_secdef_rpcs_2.sql
--
-- Same harness as 20261212160440_lock_down_secdef_rpcs.test.sql: everything
-- runs inside ONE DO block that always ends with RAISE EXCEPTION, so every
-- change it makes (the migration itself, the probe inventory item, soft
-- deletes, conversations, profile image updates) is rolled back. The results
-- come back as the exception message (JSON).
--
-- Each probe runs as a role (anon / authenticated / service_role) with
-- request.jwt.claims set, like a PostgREST request, once BEFORE and once
-- AFTER the block marked @@MIGRATION@@. With the marker empty (migration
-- already applied) both phases show the current behaviour. To test the
-- migration before applying it, paste its contents between $mig$ ... $mig$.
--
-- expect:
--   ERR     after-phase call must fail
--   OK      after-phase call must succeed
--   SAME    after-phase call must succeed with the same result as before
--   =<v>    after-phase call must succeed and return <v>
--
-- The ids are real Sage Field rows (prod project vonuwpzepwrbdlectspd):
--   parent A 893f483e-…  (has a student, DMs; owner of a dashboard grant)
--   grantee  95892630-…  (active dashboard grantee of parent A)
--   parent B 635a0ec3-…  (unrelated family, the "attacker"); member of the
--            General and Fireflies channels, not of Wildflowers
--   teacher  8206b26e-…  (not a member of Wildflowers), super admin 6db16988-…

DO $outer$
DECLARE
  c_parent_a  constant uuid := '893f483e-2724-428f-a2f9-4333831501c7';
  c_grantee   constant uuid := '95892630-582e-45ec-90ac-30a72502338b';
  c_parent_b  constant uuid := '635a0ec3-8b78-4712-b8f6-c6651f84ee61';
  c_student_a constant uuid := '64824959-cb16-473f-8f02-a6ab72604369';
  c_teacher   constant uuid := '8206b26e-7096-446d-b6b7-3cfd916c5d7e';
  c_admin     constant uuid := '6db16988-f41e-4249-b3fa-7b6720d11ac0';
  c_chan_gen  constant uuid := '0538311f-c583-4239-b359-24aa1ebe4bec';  -- General: B member
  c_chan_b    constant uuid := '3fe7da6f-1d70-49db-8acc-8cc0860e034d';  -- Fireflies: B member
  c_chan_x    constant uuid := '21afd154-ad7c-4367-afd2-37367bce7ed9';  -- Wildflowers: B, teacher not members
  c_post      constant uuid := 'efa83b8d-d942-421b-ba64-a5bce42e20b3';  -- feed post by the super admin
  c_conv_a    constant uuid := '7139ed47-3a45-4f9d-acc9-be6aa49e6bab';  -- a conversation of parent A
  v_mig text := $mig$
-- @@MIGRATION@@
$mig$;
  v_item uuid;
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
      -- wrote (a soft delete, a new conversation) is undone and probes stay
      -- independent.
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

  -- A throwaway inventory item for the soft-delete probes (rolled back).
  INSERT INTO inventory.items (title, category, added_by)
  VALUES ('secdef probe item', 'General', c_teacher)
  RETURNING id INTO v_item;

  CREATE TEMP TABLE probes (
    ord serial, name text, role text, sub uuid, q text, expect text,
    before text, after text
  ) ON COMMIT DROP;

  INSERT INTO probes (name, role, sub, q, expect) VALUES
  -- anon: every function the advisor listed, plus the new count RPC
  ('anon soft_delete_inventory_item', 'anon', NULL,
     format('select public.soft_delete_inventory_item(%L)::text', v_item), 'ERR'),
  ('anon update_student_profile_fields(A child)', 'anon', NULL,
     format('select public.update_student_profile_fields(%L)::text', c_student_a), 'ERR'),
  ('anon update_student_profile_image(A child)', 'anon', NULL,
     format('select public.update_student_profile_image(%L, %L)::text', c_student_a, 'x'), 'ERR'),
  ('anon update_user_profile_image', 'anon', NULL,
     'select public.update_user_profile_image(''x'')::text', 'ERR'),
  ('anon feed.delete_own_post', 'anon', NULL,
     format('select feed.delete_own_post(%L)::text', c_post), 'ERR'),
  ('anon feed.moderate_delete_post', 'anon', NULL,
     format('select feed.moderate_delete_post(%L)::text', c_post), 'ERR'),
  ('anon public.find_or_create_conversation', 'anon', NULL,
     format('select (public.find_or_create_conversation(%L) is not null)::text', c_teacher), 'ERR'),
  ('anon messaging.find_or_create_conversation', 'anon', NULL,
     format('select (messaging.find_or_create_conversation(%L) is not null)::text', c_teacher), 'ERR'),
  ('anon messaging.is_participant(A conv, A)', 'anon', NULL,
     format('select messaging.is_participant(%L, %L)::text', c_conv_a, c_parent_a), 'ERR'),
  ('anon teachers.is_parent_of_my_student', 'anon', NULL,
     format('select teachers.is_parent_of_my_student(%L)::text', c_parent_a), 'ERR'),
  ('anon teachers.is_teacher_of', 'anon', NULL,
     format('select teachers.is_teacher_of(%L)::text', c_student_a), 'ERR'),
  ('anon get_teacher_photos(admin)', 'anon', NULL,
     format('select json_array_length(public.get_teacher_photos(%L))::text', c_admin), 'ERR'),
  ('anon get_all_school_photos', 'anon', NULL,
     'select json_array_length(public.get_all_school_photos())::text', 'ERR'),
  ('anon get_reels_with_authors', 'anon', NULL,
     'select count(*)::text from public.get_reels_with_authors()', 'ERR'),
  ('anon public.is_staff', 'anon', NULL, 'select public.is_staff()::text', 'ERR'),
  ('anon public.is_super_admin', 'anon', NULL, 'select public.is_super_admin()::text', 'ERR'),
  ('anon budget.is_super_admin', 'anon', NULL, 'select budget.is_super_admin()::text', 'ERR'),
  ('anon inventory.is_admin', 'anon', NULL, 'select inventory.is_admin()::text', 'ERR'),
  ('anon inventory.is_teacher_or_admin', 'anon', NULL, 'select inventory.is_teacher_or_admin()::text', 'ERR'),
  ('anon care_log.is_teacher_or_admin', 'anon', NULL, 'select care_log.is_teacher_or_admin()::text', 'ERR'),
  ('anon newsletters.is_teacher_or_admin', 'anon', NULL, 'select newsletters.is_teacher_or_admin()::text', 'ERR'),
  ('anon reels.is_teacher_or_admin', 'anon', NULL, 'select reels.is_teacher_or_admin()::text', 'ERR'),
  ('anon get_channel_members(General)', 'anon', NULL,
     format('select json_array_length(public.get_channel_members(%L))::text', c_chan_gen), 'ERR'),
  ('anon get_channel_member_count(General)', 'anon', NULL,
     format('select public.get_channel_member_count(%L)::text', c_chan_gen), 'ERR'),
  ('anon RLS: calendar.events rows (policy retargeted, must not error)', 'anon', NULL,
     'select count(*)::text from calendar.events', 'SAME'),

  -- parent B (signed in, unrelated family)
  ('B soft_delete_inventory_item', 'authenticated', c_parent_b,
     format('select public.soft_delete_inventory_item(%L)::text', v_item), 'ERR'),
  ('B get_channel_members(Wildflowers, not a member)', 'authenticated', c_parent_b,
     format('select json_array_length(public.get_channel_members(%L))::text', c_chan_x), 'ERR'),
  ('B messaging.is_participant(A conv, A)', 'authenticated', c_parent_b,
     format('select messaging.is_participant(%L, %L)::text', c_conv_a, c_parent_a), '=false'),
  ('B messaging.find_or_create_conversation (legacy)', 'authenticated', c_parent_b,
     format('select (messaging.find_or_create_conversation(%L) is not null)::text', c_teacher), 'ERR'),
  ('B update_student_profile_fields(A child) still refused', 'authenticated', c_parent_b,
     format('select public.update_student_profile_fields(%L)::text', c_student_a), 'SAME'),
  ('B update_student_profile_image(A child) still refused', 'authenticated', c_parent_b,
     format('select public.update_student_profile_image(%L, %L)::text', c_student_a, 'x'), 'ERR'),
  ('B get_reels_with_authors (no callers)', 'authenticated', c_parent_b,
     'select count(*)::text from public.get_reels_with_authors()', 'ERR'),

  -- real callers keep working
  ('B get_channel_member_count(Wildflowers)  [mobile channel list]', 'authenticated', c_parent_b,
     format('select (public.get_channel_member_count(%L) > 0)::text', c_chan_x), '=true'),
  ('B get_channel_members(Fireflies, member)  [mobile members sheet]', 'authenticated', c_parent_b,
     format('select json_array_length(public.get_channel_members(%L))::text', c_chan_b), 'SAME'),
  ('B get_channel_members(General, member)', 'authenticated', c_parent_b,
     format('select json_array_length(public.get_channel_members(%L))::text', c_chan_gen), 'SAME'),
  ('teacher get_channel_members(Wildflowers, staff)', 'authenticated', c_teacher,
     format('select json_array_length(public.get_channel_members(%L))::text', c_chan_x), 'SAME'),
  ('super admin get_channel_members(Wildflowers)', 'authenticated', c_admin,
     format('select json_array_length(public.get_channel_members(%L))::text', c_chan_x), 'SAME'),
  ('service get_channel_members(Wildflowers)  [web]', 'service_role', NULL,
     format('select json_array_length(public.get_channel_members(%L))::text', c_chan_x), 'SAME'),
  ('service count = members list length (General)', 'service_role', NULL,
     format('select (public.get_channel_member_count(%L) = json_array_length(public.get_channel_members(%L)))::text', c_chan_gen, c_chan_gen), '=true'),
  ('service count = members list length (Wildflowers)', 'service_role', NULL,
     format('select (public.get_channel_member_count(%L) = json_array_length(public.get_channel_members(%L)))::text', c_chan_x, c_chan_x), '=true'),

  ('teacher soft_delete_inventory_item  [staff inventory]', 'authenticated', c_teacher,
     format('select public.soft_delete_inventory_item(%L)::text', v_item), 'OK'),
  ('super admin soft_delete_inventory_item', 'authenticated', c_admin,
     format('select public.soft_delete_inventory_item(%L)::text', v_item), 'OK'),
  ('teacher RLS: inventory.items rows', 'authenticated', c_teacher,
     'select count(*)::text from inventory.items', 'SAME'),

  ('A update_student_profile_fields(own child, no changes)  [mobile]', 'authenticated', c_parent_a,
     format('select public.update_student_profile_fields(%L)::text', c_student_a), 'SAME'),
  ('grantee update_student_profile_fields(A child)', 'authenticated', c_grantee,
     format('select public.update_student_profile_fields(%L)::text', c_student_a), 'SAME'),
  ('A update_student_profile_image(own child)  [mobile]', 'authenticated', c_parent_a,
     format('select public.update_student_profile_image(%L, %L)::text', c_student_a, 'x'), 'SAME'),
  ('A update_user_profile_image  [mobile]', 'authenticated', c_parent_a,
     'select public.update_user_profile_image(''x'')::text', 'SAME'),
  ('super admin feed.delete_own_post(own post)  [mobile feed]', 'authenticated', c_admin,
     format('select feed.delete_own_post(%L)::text', c_post), 'SAME'),
  ('super admin feed.moderate_delete_post  [mobile feed]', 'authenticated', c_admin,
     format('select feed.moderate_delete_post(%L)::text', c_post), 'SAME'),
  ('teacher feed.moderate_delete_post still refused', 'authenticated', c_teacher,
     format('select feed.moderate_delete_post(%L)::text', c_post), 'ERR'),

  ('A find_or_create_conversation(teacher)  [mobile parent compose]', 'authenticated', c_parent_a,
     format('select (public.find_or_create_conversation(%L) is not null)::text', c_teacher), 'SAME'),
  ('teacher find_or_create_conversation(A)  [mobile staff compose]', 'authenticated', c_teacher,
     format('select (public.find_or_create_conversation(%L) is not null)::text', c_parent_a), 'SAME'),
  ('A messaging.is_participant(own conv, A)', 'authenticated', c_parent_a,
     format('select messaging.is_participant(%L, %L)::text', c_conv_a, c_parent_a), 'SAME'),
  ('A RLS: messaging.conversations rows', 'authenticated', c_parent_a,
     'select count(*)::text from messaging.conversations', 'SAME'),
  ('A RLS: messaging.conversation_participants rows', 'authenticated', c_parent_a,
     'select count(*)::text from messaging.conversation_participants', 'SAME'),

  ('A get_all_school_photos  [mobile parent gallery]', 'authenticated', c_parent_a,
     'select json_array_length(public.get_all_school_photos())::text', 'SAME'),
  ('teacher get_teacher_photos(admin)  [mobile staff photos]', 'authenticated', c_teacher,
     format('select json_array_length(public.get_teacher_photos(%L))::text', c_admin), 'SAME'),
  ('service get_all_school_photos  [web]', 'service_role', NULL,
     'select json_array_length(public.get_all_school_photos())::text', 'SAME'),
  ('service get_reels_with_authors', 'service_role', NULL,
     'select count(*)::text from public.get_reels_with_authors()', 'SAME'),

  ('teacher public.is_staff', 'authenticated', c_teacher, 'select public.is_staff()::text', 'SAME'),
  ('super admin public.is_super_admin', 'authenticated', c_admin, 'select public.is_super_admin()::text', 'SAME'),
  ('teacher teachers.is_teacher_of(B child)', 'authenticated', c_teacher,
     format('select teachers.is_teacher_of(%L)::text', '23c9854d-3d14-4639-83a5-4b99536d2d50'), 'SAME'),
  ('teacher RLS: admin.students rows', 'authenticated', c_teacher,
     'select count(*)::text from admin.students', 'SAME'),
  ('teacher RLS: admin.users rows (is_parent_of_my_student)', 'authenticated', c_teacher,
     'select count(*)::text from admin.users', 'SAME'),
  ('teacher RLS: care_log.entries rows', 'authenticated', c_teacher,
     'select count(*)::text from care_log.entries', 'SAME'),
  ('teacher RLS: newsletters.newsletters rows', 'authenticated', c_teacher,
     'select count(*)::text from newsletters.newsletters', 'SAME'),
  ('super admin RLS: budget.income rows', 'authenticated', c_admin,
     'select count(*)::text from budget.income', 'SAME'),
  ('super admin RLS: calendar.events rows', 'authenticated', c_admin,
     'select count(*)::text from calendar.events', 'SAME'),
  ('A RLS: calendar.events rows (parent events)', 'authenticated', c_parent_a,
     'select count(*)::text from calendar.events', 'SAME'),
  ('B RLS: budget.income rows (none)', 'authenticated', c_parent_b,
     'select count(*)::text from budget.income', 'SAME');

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
    v_pass := CASE
      WHEN p.expect = 'ERR'  THEN p.after LIKE 'ERR%'
      WHEN p.expect = 'OK'   THEN p.after LIKE 'OK%'
      WHEN p.expect = 'SAME' THEN p.after LIKE 'OK%' AND p.after = p.before
      WHEN p.expect LIKE '=%' THEN p.after = 'OK ' || substr(p.expect, 2)
    END;
    IF NOT v_pass THEN v_fail := v_fail + 1; END IF;
    -- One compact line per probe so the whole report fits in one message.
    v_res := v_res || to_jsonb(
      CASE WHEN v_pass THEN 'pass' ELSE 'FAIL' END || ' [' || p.expect || '] ' || p.name
      || ' :: ' || left(regexp_replace(p.before, '^ERR 42501 permission denied for ', 'denied '), 45)
      || ' => ' || left(regexp_replace(p.after, '^ERR 42501 permission denied for ', 'denied '), 45));
  END LOOP;

  RAISE EXCEPTION 'ROLLED BACK. failures=% results=%', v_fail, v_res;
END
$outer$;
