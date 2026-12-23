-- Tests for 20261222120000_staff_messaging.sql
--
-- One DO block that always ends with RAISE EXCEPTION, so every fixture and
-- write is rolled back; the results come back in the exception message
-- ("failures=0" is a pass). It makes its own users, so it needs no seed data.
-- Run it AFTER the migration, on local Supabase:
--   docker exec -i supabase_db_sagefield-school-landing \
--     psql -U postgres -d postgres < supabase/tests/20261222120000_staff_messaging.test.sql
--
-- Each probe runs as a role with request.jwt.claims set, like a real request.
-- expect: ERR (must fail) or an exact "OK <value>".

DO $outer$
DECLARE
  ann    uuid := gen_random_uuid();  -- teacher, group owner
  ben    uuid := gen_random_uuid();  -- teacher, member
  cat    uuid := gen_random_uuid();  -- aide, member
  boss   uuid := gen_random_uuid();  -- super admin, NOT a member
  dee    uuid := gen_random_uuid();  -- teacher, not a member (added later)
  par    uuid := gen_random_uuid();  -- parent
  kin    uuid := gen_random_uuid();  -- parent linked to ann AND par (worst case grants)
  grp    uuid := gen_random_uuid();
  dm     uuid;
  pdm    uuid;                       -- ordinary parent thread
  m_old  uuid; m_pdm uuid;
  img    text;
  r      jsonb := '[]'::jsonb;
  fails  int := 0;
  who    record;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT id, id || '@staff-messaging.test' FROM unnest(ARRAY[ann,ben,cat,boss,dee,par,kin]) id;
  INSERT INTO admin.users (id, email, full_name, role)
  SELECT v.id, v.id || '@staff-messaging.test', v.n, v.role
  FROM (VALUES (ann,'Ann','teacher'),(ben,'Ben','teacher'),(cat,'Cat','teacher_aide'),(boss,'Boss','super_admin'),
               (dee,'Dee','teacher'),(par,'Par','parent'),(kin,'Kin','parent')) v(id,n,role)
  ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name, role = EXCLUDED.role;
  INSERT INTO parent_app.dashboard_access_grants (owner_id, grantee_id, invited_email, status)
  VALUES (ann, kin, 'kin1@staff-messaging.test', 'active'), (par, kin, 'kin2@staff-messaging.test', 'active');

  CREATE TEMP TABLE res (ord serial, name text, expect text, got text) ON COMMIT DROP;

  -- Runs p_sql as the user. p_keep keeps its writes; otherwise they are undone.
  EXECUTE $f$
    CREATE FUNCTION pg_temp.probe(p_name text, p_role text, p_sub uuid, p_sql text, p_expect text, p_keep boolean DEFAULT false)
    RETURNS text LANGUAGE plpgsql AS $p$
    DECLARE v text;
    BEGIN
      PERFORM set_config('request.jwt.claims',
        jsonb_strip_nulls(jsonb_build_object('role', p_role, 'sub', p_sub))::text, true);
      EXECUTE format('SET LOCAL ROLE %I', p_role);
      BEGIN
        EXECUTE p_sql INTO v;
        v := 'OK ' || coalesce(v, 'null');
        IF NOT p_keep THEN RAISE EXCEPTION USING ERRCODE = 'PT999'; END IF;
      EXCEPTION
        WHEN SQLSTATE 'PT999' THEN NULL;
        WHEN OTHERS THEN v := 'ERR ' || SQLSTATE || ' ' || SQLERRM;
      END;
      RESET ROLE;
      PERFORM set_config('request.jwt.claims', '', true);
      INSERT INTO res (name, expect, got) VALUES (p_name, p_expect, v);
      RETURN v;
    END $p$;
  $f$;

  -- ── Creating ──
  PERFORM pg_temp.probe('teacher creates a group', 'authenticated', ann,
    format('select public.create_staff_group(%L, %L, %L)', grp, ' Field day ', ARRAY[ben,cat]), 'OK '||grp, true);
  PERFORM pg_temp.probe('retry returns the same group', 'authenticated', ann,
    format('select public.create_staff_group(%L, %L, %L)', grp, 'Field day', ARRAY[ben,cat]), 'OK '||grp, true);
  PERFORM pg_temp.probe('someone else cannot reuse the id', 'authenticated', dee,
    format('select public.create_staff_group(%L, %L, %L)', grp, 'x', ARRAY[ben,cat]), 'ERR');
  PERFORM pg_temp.probe('group with a parent refused', 'authenticated', ann,
    format('select public.create_staff_group(gen_random_uuid(), %L, %L)', 'x', ARRAY[ben,par]), 'ERR');
  PERFORM pg_temp.probe('group with one other person refused', 'authenticated', ann,
    format('select public.create_staff_group(gen_random_uuid(), %L, %L)', 'x', ARRAY[ben,ann]), 'ERR');
  PERFORM pg_temp.probe('blank name refused', 'authenticated', ann,
    format('select public.create_staff_group(gen_random_uuid(), %L, %L)', '  ', ARRAY[ben,cat]), 'ERR');
  PERFORM pg_temp.probe('parent cannot create a group', 'authenticated', par,
    format('select public.create_staff_group(gen_random_uuid(), %L, %L)', 'x', ARRAY[ann,ben]), 'ERR');
  PERFORM pg_temp.probe('anon cannot create a group', 'anon', NULL,
    format('select public.create_staff_group(gen_random_uuid(), %L, %L)', 'x', ARRAY[ann,ben]), 'ERR');

  PERFORM pg_temp.probe('teacher starts a one-on-one', 'authenticated', ann,
    format('select (public.find_or_create_conversation(%L) is not null)::text', ben), 'OK true', true);
  SELECT c.id INTO dm FROM messaging.conversations c
  WHERE c.kind = 'staff_direct' AND EXISTS (SELECT 1 FROM messaging.conversation_participants p WHERE p.conversation_id=c.id AND p.user_id=ann);
  PERFORM pg_temp.probe('the other person gets the same thread', 'authenticated', ben,
    format('select public.find_or_create_conversation(%L)', ann), 'OK '||dm);
  PERFORM pg_temp.probe('messaging yourself refused', 'authenticated', ann,
    format('select public.find_or_create_conversation(%L)', ann), 'ERR');

  -- ── Posting ──
  img := ann || '/' || grp || '/1-plan.jpg';
  INSERT INTO messaging.messages (conversation_id, sender_id, body, image_url, created_at)
  VALUES (grp, ann, 'secret group', img, now()) RETURNING id INTO m_old;
  INSERT INTO messaging.messages (conversation_id, sender_id, body) VALUES (dm, ann, 'secret dm');
  INSERT INTO storage.objects (bucket_id, name) VALUES ('staff-message-attachments', img);

  PERFORM pg_temp.probe('member posts', 'authenticated', ben,
    format('insert into messaging.messages(conversation_id,sender_id,body) values(%L,%L,%L) returning body', grp, ben, 'hi'), 'OK hi');
  PERFORM pg_temp.probe('member cannot post as someone else', 'authenticated', ben,
    format('insert into messaging.messages(conversation_id,sender_id,body) values(%L,%L,%L) returning body', grp, ann, 'hi'), 'ERR');
  PERFORM pg_temp.probe('public attachment link refused', 'authenticated', ben,
    format('insert into messaging.messages(conversation_id,sender_id,body,image_url) values(%L,%L,%L,%L) returning body', grp, ben, '', 'https://x.supabase.co/storage/v1/object/public/message-images/a.jpg'), 'ERR');
  PERFORM pg_temp.probe('attachment path from another chat refused', 'authenticated', ben,
    format('insert into messaging.messages(conversation_id,sender_id,body,file_url) values(%L,%L,%L,%L) returning body', dm, ben, '', img), 'ERR');
  PERFORM pg_temp.probe('member uploads to own folder', 'authenticated', ben,
    format('insert into storage.objects(bucket_id,name) values(%L,%L) returning bucket_id', 'staff-message-attachments', ben||'/'||grp||'/a.jpg'), 'OK staff-message-attachments');
  PERFORM pg_temp.probe('member cannot upload to another folder', 'authenticated', ben,
    format('insert into storage.objects(bucket_id,name) values(%L,%L) returning bucket_id', 'staff-message-attachments', ann||'/'||grp||'/a.jpg'), 'ERR');

  -- ── Outsiders see nothing ──
  FOR who IN SELECT * FROM (VALUES
      ('parent','authenticated',par), ('linked family account','authenticated',kin),
      ('non-member teacher','authenticated',dee), ('non-member super admin','authenticated',boss)) v(n,role,id)
  LOOP
    PERFORM pg_temp.probe(who.n||': messages', who.role, who.id,
      format('select count(*) from messaging.messages where conversation_id in (%L,%L)', grp, dm), 'OK 0');
    PERFORM pg_temp.probe(who.n||': conversations', who.role, who.id,
      format('select count(*) from messaging.conversations where id in (%L,%L)', grp, dm), 'OK 0');
    PERFORM pg_temp.probe(who.n||': participants', who.role, who.id,
      format('select count(*) from messaging.conversation_participants where conversation_id in (%L,%L)', grp, dm), 'OK 0');
    PERFORM pg_temp.probe(who.n||': own list', who.role, who.id,
      format('select count(*) from public.get_conversation_list(%L) where id in (%L,%L)', who.id, grp, dm), 'OK 0');
    PERFORM pg_temp.probe(who.n||': details', who.role, who.id,
      format('select public.get_staff_conversation_details(%L)', grp), 'OK null');
    PERFORM pg_temp.probe(who.n||': attachment', who.role, who.id,
      format('select count(*) from storage.objects where bucket_id=%L', 'staff-message-attachments'), 'OK 0');
    PERFORM pg_temp.probe(who.n||': post', who.role, who.id,
      format('insert into messaging.messages(conversation_id,sender_id,body) values(%L,%L,%L) returning body', grp, who.id, 'x'), 'ERR');
    PERFORM pg_temp.probe(who.n||': upload', who.role, who.id,
      format('insert into storage.objects(bucket_id,name) values(%L,%L) returning name', 'staff-message-attachments', who.id||'/'||grp||'/a.jpg'), 'ERR');
    PERFORM pg_temp.probe(who.n||': add self directly', who.role, who.id,
      format('insert into messaging.conversation_participants(conversation_id,user_id) values(%L,%L) returning user_id', grp, who.id), 'ERR');
    PERFORM pg_temp.probe(who.n||': add self by function', who.role, who.id,
      format('select public.add_staff_group_members(%L, %L)', grp, ARRAY[who.id]), 'ERR');
    PERFORM pg_temp.probe(who.n||': mark read changes nothing', who.role, who.id,
      format('select public.mark_conversation_read(%L)', dm), 'OK ', true);
  END LOOP;
  PERFORM pg_temp.probe('unread DM still unread after outsiders tried', 'service_role', NULL,
    format('select count(*) from messaging.messages where conversation_id=%L and read_at is null', dm), 'OK 1');
  PERFORM pg_temp.probe('anon: messages', 'anon', NULL, 'select count(*) from messaging.messages', 'ERR');
  PERFORM pg_temp.probe('super admin viewing as teacher: no staff chats', 'authenticated', boss,
    format('select count(*) from public.get_conversation_list(%L) where kind like %L', ann, 'staff%'), 'OK 0');
  PERFORM pg_temp.probe('linked account viewing as teacher: no staff chats', 'authenticated', kin,
    format('select count(*) from public.get_conversation_list(%L) where kind like %L', ann, 'staff%'), 'ERR_OR_0');
  PERFORM pg_temp.probe('client cannot create a conversation row', 'authenticated', ann,
    'insert into messaging.conversations(kind) values(''direct'') returning kind', 'ERR');

  -- ── Guards hold for the service role ──
  PERFORM pg_temp.probe('service role cannot add a parent', 'service_role', NULL,
    format('insert into messaging.conversation_participants(conversation_id,user_id) values(%L,%L) returning user_id', grp, par), 'ERR');
  PERFORM pg_temp.probe('service role cannot add a third person to a one-on-one', 'service_role', NULL,
    format('insert into messaging.conversation_participants(conversation_id,user_id) values(%L,%L) returning user_id', dm, dee), 'ERR');
  PERFORM pg_temp.probe('service role cannot turn a staff chat into a parent chat', 'service_role', NULL,
    format('update messaging.conversations set kind=%L where id=%L returning kind', 'direct', grp), 'ERR');
  PERFORM public.add_grantee_to_owner_conversations(ann, kin);
  PERFORM pg_temp.probe('linking a family account never joins staff chats', 'service_role', NULL,
    format('select count(*) from messaging.conversation_participants where user_id=%L and conversation_id in (%L,%L)', kin, grp, dm), 'OK 0');

  -- ── Members ──
  PERFORM pg_temp.probe('member list: name and unread', 'authenticated', ben,
    format('select other_user_name||%L||unread_count||%L||participant_count||%L||is_group from public.get_conversation_list(%L) where id=%L', '|','|','|', ben, grp), 'OK Field day|1|3|true');
  PERFORM pg_temp.probe('web list agrees', 'service_role', NULL,
    format('select display_name||%L||unread_count||%L||kind from public.get_conversations_with_meta(%L) where conversation_id=%L', '|','|', ben, grp), 'OK Field day|1|staff_group');
  PERFORM pg_temp.probe('unread total', 'authenticated', ben, 'select public.get_unread_message_count()', 'OK 2');
  PERFORM pg_temp.probe('member opens attachment', 'authenticated', ben,
    format('select count(*) from storage.objects where name=%L', img), 'OK 1');
  PERFORM pg_temp.probe('ben reads the group', 'authenticated', ben, format('select public.mark_conversation_read(%L)', grp), 'OK ', true);
  PERFORM pg_temp.probe('ben unread now', 'authenticated', ben, 'select public.get_unread_message_count()', 'OK 1');
  PERFORM pg_temp.probe('cat is still unread', 'authenticated', cat, 'select public.get_unread_message_count()', 'OK 1');
  PERFORM pg_temp.probe('nobody can edit message text', 'authenticated', ben,
    format('update messaging.messages set body=%L where id=%L returning body', 'forged', m_old), 'ERR');

  -- ── Managing ──
  PERFORM pg_temp.probe('member cannot rename', 'authenticated', ben, format('select public.rename_staff_group(%L,%L)', grp, 'x'), 'ERR');
  PERFORM pg_temp.probe('member cannot add', 'authenticated', ben, format('select public.add_staff_group_members(%L,%L)', grp, ARRAY[dee]), 'ERR');
  PERFORM pg_temp.probe('member cannot remove', 'authenticated', ben, format('select public.remove_staff_group_member(%L,%L)', grp, cat), 'ERR');
  PERFORM pg_temp.probe('owner cannot add a parent', 'authenticated', ann, format('select public.add_staff_group_members(%L,%L)', grp, ARRAY[par]), 'ERR');
  PERFORM pg_temp.probe('owner renames', 'authenticated', ann, format('select public.rename_staff_group(%L,%L)', grp, 'Field day 2'), 'OK ', true);

  -- Everything here shares one now(), so move the earlier message into the past.
  UPDATE messaging.messages SET created_at = now() - interval '1 hour' WHERE id = m_old;
  UPDATE messaging.conversation_participants SET joined_at = now() - interval '2 hours' WHERE conversation_id = grp;
  PERFORM pg_temp.probe('owner adds dee and the super admin', 'authenticated', ann,
    format('select public.add_staff_group_members(%L,%L)', grp, ARRAY[dee,boss]), 'OK ', true);
  INSERT INTO messaging.messages (conversation_id, sender_id, body) VALUES (grp, ann, 'after dee');
  PERFORM pg_temp.probe('new member sees only later messages', 'authenticated', dee,
    format('select string_agg(body, %L) from messaging.messages where conversation_id=%L', ',', grp), 'OK after dee');
  PERFORM pg_temp.probe('new member cannot open earlier attachment', 'authenticated', dee,
    format('select count(*) from storage.objects where name=%L', img), 'OK 0');
  PERFORM pg_temp.probe('new member unread', 'authenticated', dee, 'select public.get_unread_message_count()', 'OK 1');
  PERFORM pg_temp.probe('super admin in the group can manage', 'authenticated', boss,
    format('select public.get_staff_conversation_details(%L)->>%L', grp, 'can_manage'), 'OK true');

  -- ── Losing access ──
  PERFORM pg_temp.probe('owner removes cat', 'authenticated', ann, format('select public.remove_staff_group_member(%L,%L)', grp, cat), 'OK ', true);
  PERFORM pg_temp.probe('removed member sees nothing', 'authenticated', cat, format('select count(*) from messaging.messages where conversation_id=%L', grp), 'OK 0');
  UPDATE admin.users SET is_deleted = true WHERE id = dee;
  PERFORM pg_temp.probe('deactivated member sees nothing', 'authenticated', dee, format('select count(*) from messaging.messages where conversation_id=%L', grp), 'OK 0');
  PERFORM pg_temp.probe('deactivated member cannot post', 'authenticated', dee,
    format('insert into messaging.messages(conversation_id,sender_id,body) values(%L,%L,%L) returning body', grp, dee, 'x'), 'ERR');
  UPDATE admin.users SET role = 'parent' WHERE id = ben;
  PERFORM pg_temp.probe('teacher changed to parent sees nothing', 'authenticated', ben, format('select count(*) from messaging.messages where conversation_id in (%L,%L)', grp, dm), 'OK 0');
  PERFORM pg_temp.probe('teacher changed to parent: list', 'authenticated', ben, format('select count(*) from public.get_conversation_list(%L)', ben), 'OK 0');
  UPDATE admin.users SET role = 'teacher' WHERE id = ben;
  PERFORM pg_temp.probe('owner leaves', 'authenticated', ann, format('select public.leave_staff_group(%L)', grp), 'OK ', true);
  PERFORM pg_temp.probe('ownership passes to the longest-standing member', 'authenticated', ben,
    format('select public.get_staff_conversation_details(%L)->>%L', grp, 'can_manage'), 'OK true');
  PERFORM pg_temp.probe('old owner sees nothing', 'authenticated', ann, format('select count(*) from messaging.messages where conversation_id=%L', grp), 'OK 0');

  -- ── Parent threads work as before ──
  PERFORM pg_temp.probe('parent starts a chat with a teacher', 'authenticated', par,
    format('select (public.find_or_create_conversation(%L) is not null)::text', ben), 'OK true', true);
  SELECT c.id INTO pdm FROM messaging.conversations c
  WHERE c.kind = 'direct' AND EXISTS (SELECT 1 FROM messaging.conversation_participants p WHERE p.conversation_id=c.id AND p.user_id=par);
  INSERT INTO messaging.messages (conversation_id, sender_id, body, image_url, created_at)
  VALUES (pdm, ben, 'hello parent', 'https://x/public/a.jpg', now() - interval '1 day') RETURNING id INTO m_pdm;
  FOR who IN SELECT * FROM (VALUES ('parent',par),('linked account',kin),('teacher',ben),('super admin (view as)',boss)) v(n,id) LOOP
    PERFORM pg_temp.probe(who.n||' reads the parent thread', 'authenticated', who.id,
      format('select body from messaging.messages where id=%L', m_pdm), 'OK hello parent');
  END LOOP;
  PERFORM pg_temp.probe('other teacher cannot read the parent thread', 'authenticated', ann, format('select count(*) from messaging.messages where id=%L', m_pdm), 'OK 0');
  PERFORM pg_temp.probe('parent marks read the old way', 'authenticated', par,
    format('update messaging.messages set read_at=now() where id=%L returning (read_at is not null)::text', m_pdm), 'OK true');
  PERFORM pg_temp.probe('parent list', 'authenticated', par,
    format('select other_user_name||%L||unread_count||%L||kind from public.get_conversation_list(%L)', '|', '|', par), 'OK Ben|1|direct');
  PERFORM pg_temp.probe('super admin views the parent''s list', 'authenticated', boss,
    format('select count(*) from public.get_conversation_list(%L)', par), 'OK 1');

  SELECT count(*) FILTER (WHERE NOT ok), jsonb_agg(jsonb_build_object('probe', name, 'expect', expect, 'got', left(got, 120))) FILTER (WHERE NOT ok)
  INTO fails, r
  FROM (
    SELECT *, COALESCE(CASE expect WHEN 'ERR' THEN got LIKE 'ERR 42501%' OR got LIKE 'ERR 22023%' OR got LIKE 'ERR 23514%'
                          WHEN 'ERR_OR_0' THEN got LIKE 'ERR 42501%' OR got = 'OK 0'
                          ELSE got = expect END, false) AS ok
    FROM res ORDER BY ord
  ) t;
  RAISE EXCEPTION 'ROLLED BACK. probes=% failures=% %', (SELECT count(*) FROM res), fails, COALESCE(jsonb_pretty(r), '');
END
$outer$;
