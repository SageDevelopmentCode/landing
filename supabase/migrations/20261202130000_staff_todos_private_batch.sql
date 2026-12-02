-- Staff to-dos: a private to-do keeps its deleted copies private too.
--
-- The SELECT policy lets staff read deleted rows (see 20261128130000), and
-- only checks is_private. When a super admin makes a shared to-do private,
-- the app patches the live copies; copies for people taken off it in the same
-- save, and copies deleted in earlier saves, kept is_private = false, so a
-- teacher could still read the title and notes. Rule from here on: if any copy
-- in a batch is private, every deleted copy in that batch is private.
--   • guard: a copy soft-deleted from a batch with a live private copy turns
--     private (deleted private copies left from before the batch was made
--     public again don't count),
--     and the "private copies go to super admins" check only covers live rows
--     (a deleted, private copy may belong to a teacher; it can't come back)
--   • staff_todos_private_batch: making a live copy private marks the batch's
--     deleted copies private
--   • restore_staff_todos skips private copies a teacher would get back
--   • backfill for batches already private

-- ─── Guard ────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION teachers.staff_todos_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Service role (no auth.uid()) is trusted.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  NEW.assigned_by := OLD.assigned_by;

  IF (
       NEW.title       IS DISTINCT FROM OLD.title
    OR NEW.notes       IS DISTINCT FROM OLD.notes
    OR NEW.due_date    IS DISTINCT FROM OLD.due_date
    OR NEW.is_priority IS DISTINCT FROM OLD.is_priority
    OR NEW.is_private  IS DISTINCT FROM OLD.is_private
    OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id
    OR NEW.is_deleted  IS DISTINCT FROM OLD.is_deleted
    OR NEW.created_by  IS DISTINCT FROM OLD.created_by
    OR NEW.batch_id    IS DISTINCT FROM OLD.batch_id
    OR NEW.created_at  IS DISTINCT FROM OLD.created_at
  ) AND OLD.created_by IS DISTINCT FROM auth.uid()
    AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the person who added this to-do can change it'
      USING ERRCODE = '42501';
  END IF;

  -- A copy taken off a to-do whose live copies are private stays private, so
  -- teachers can't read it. Only live copies count: a batch made public again
  -- keeps its older deleted copies private, and those mustn't drag new
  -- deletions private (the teacher's write would fail, and Undo would skip it).
  IF NEW.is_deleted AND NOT OLD.is_deleted AND NOT NEW.is_private
     AND EXISTS (
       SELECT 1 FROM teachers.staff_todos s
        WHERE s.batch_id = NEW.batch_id
          AND s.id <> NEW.id
          AND s.is_private
          AND NOT s.is_deleted
     ) THEN
    NEW.is_private := true;
  END IF;

  -- A live private copy must belong to a super admin (checked when it turns
  -- private, is reassigned, or is restored).
  IF NEW.is_private
     AND NOT NEW.is_deleted
     AND (
          NEW.is_private  IS DISTINCT FROM OLD.is_private
       OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id
       OR NEW.is_deleted  IS DISTINCT FROM OLD.is_deleted
     )
     AND NOT EXISTS (
       SELECT 1 FROM admin.users u
        WHERE u.id = NEW.assignee_id
          AND u.role = 'super_admin'
     ) THEN
    RAISE EXCEPTION 'Private to-dos can only be assigned to super admins'
      USING ERRCODE = '42501';
  END IF;

  -- Ticking records who did it; unticking clears it.
  IF NEW.completed_at IS DISTINCT FROM OLD.completed_at THEN
    NEW.completed_by := CASE WHEN NEW.completed_at IS NULL THEN NULL ELSE auth.uid() END;
  ELSIF NEW.completed_by IS DISTINCT FROM OLD.completed_by THEN
    NEW.completed_by := OLD.completed_by;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION teachers.staff_todos_guard() FROM public, anon, authenticated;

-- ─── Making a to-do private hides its deleted copies too ──────────────────────
-- Runs as the owner, so it reaches deleted rows the UPDATE policy can't. Only a
-- super admin can set is_private (UPDATE policy WITH CHECK), so the guard
-- passes for these rows.
CREATE OR REPLACE FUNCTION teachers.staff_todos_private_batch()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE teachers.staff_todos
     SET is_private = true
   WHERE batch_id = NEW.batch_id
     AND is_deleted
     AND NOT is_private;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION teachers.staff_todos_private_batch() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS staff_todos_private_batch ON teachers.staff_todos;
CREATE TRIGGER staff_todos_private_batch
  AFTER UPDATE ON teachers.staff_todos
  FOR EACH ROW
  WHEN (NEW.is_private AND NOT OLD.is_private AND NOT NEW.is_deleted)
  EXECUTE FUNCTION teachers.staff_todos_private_batch();

-- ─── Undo never brings back a private copy for someone who can't see it ──────
CREATE OR REPLACE FUNCTION teachers.restore_staff_todos(todo_ids UUID[])
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  restored INTEGER;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  UPDATE teachers.staff_todos t
     SET is_deleted = false
   WHERE t.id = ANY (todo_ids)
     AND t.is_deleted = true
     AND (t.created_by = auth.uid() OR public.is_super_admin())
     AND (
       NOT t.is_private
       OR (
         public.is_super_admin()
         AND EXISTS (
           SELECT 1 FROM admin.users u
            WHERE u.id = t.assignee_id
              AND u.role = 'super_admin'
         )
       )
     );

  GET DIAGNOSTICS restored = ROW_COUNT;
  RETURN restored;
END;
$$;

REVOKE ALL ON FUNCTION teachers.restore_staff_todos(UUID[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION teachers.restore_staff_todos(UUID[]) TO authenticated;

-- ─── Backfill: to-dos already private ─────────────────────────────────────────
UPDATE teachers.staff_todos d
   SET is_private = true
 WHERE d.is_deleted
   AND NOT d.is_private
   AND EXISTS (
     SELECT 1 FROM teachers.staff_todos p
      WHERE p.batch_id = d.batch_id
        AND p.is_private
   );
