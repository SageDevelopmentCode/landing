-- Staff to-dos: let soft deletes through.
--
-- PostgREST counts updated rows with a RETURNING clause, and Postgres checks a
-- RETURNING row against the SELECT policy. The original SELECT policy hid
-- is_deleted rows, so setting is_deleted = true failed with "new row violates
-- row-level security policy". Staff may now read deleted rows at the RLS
-- level; the app already filters them out with .eq("is_deleted", false).
-- The UPDATE policy still only matches live rows, and Undo still goes through
-- teachers.restore_staff_todos().

DROP POLICY IF EXISTS "staff_select_staff_todos" ON teachers.staff_todos;

CREATE POLICY "staff_select_staff_todos"
  ON teachers.staff_todos
  FOR SELECT TO authenticated
  USING (public.is_staff());
