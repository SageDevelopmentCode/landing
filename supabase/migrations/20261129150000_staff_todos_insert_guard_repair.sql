-- Staff to-dos: make sure the insert guard trigger exists.
--
-- 20261129140000 changed the insert policy to require assigned_by = auth.uid()
-- and replaced the insert guard *function* that fills assigned_by in, but it
-- never created the trigger: that lives in 20261129130000. On a database that
-- has the 140000 policy without the 130000 trigger, assigned_by stays NULL and
-- every insert fails with "new row violates row-level security policy".
--
-- This migration is idempotent. It brings teachers.staff_todos to the intended
-- 130000 + 140000 end state whatever was applied before it, including 130000's
-- backfill that gives every copy in a batch the batch owner's created_by.

-- ─── Column ────────────────────────────────────────────────────────────────────
ALTER TABLE teachers.staff_todos
  ADD COLUMN IF NOT EXISTS assigned_by UUID REFERENCES admin.users (id) ON DELETE SET NULL;

UPDATE teachers.staff_todos
   SET assigned_by = created_by
 WHERE assigned_by IS NULL;

-- ─── Insert guard: stamp the acting user, then the batch owner ────────────────
CREATE OR REPLACE FUNCTION teachers.staff_todos_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  owner UUID;
BEGIN
  -- Service role (no auth.uid()) is trusted.
  IF auth.uid() IS NULL THEN
    IF NEW.assigned_by IS NULL THEN
      NEW.assigned_by := NEW.created_by;
    END IF;
    RETURN NEW;
  END IF;

  -- Notifications name whoever added this copy, not the batch owner.
  NEW.assigned_by := auth.uid();

  SELECT t.created_by INTO owner
    FROM teachers.staff_todos t
   WHERE t.batch_id = NEW.batch_id
   ORDER BY t.created_at, t.id
   LIMIT 1;

  IF owner IS NULL THEN
    -- A new batch belongs to whoever adds it.
    NEW.created_by := auth.uid();
  ELSE
    IF owner IS DISTINCT FROM auth.uid() AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Only the person who added this to-do can share it'
        USING ERRCODE = '42501';
    END IF;
    NEW.created_by := owner;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION teachers.staff_todos_insert_guard() FROM public, anon, authenticated;

-- The part that was missing.
DROP TRIGGER IF EXISTS staff_todos_insert_guard ON teachers.staff_todos;
CREATE TRIGGER staff_todos_insert_guard
  BEFORE INSERT ON teachers.staff_todos
  FOR EACH ROW EXECUTE FUNCTION teachers.staff_todos_insert_guard();

-- ─── Update guard: assigned_by is fixed at insert ─────────────────────────────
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

DROP TRIGGER IF EXISTS staff_todos_guard ON teachers.staff_todos;
CREATE TRIGGER staff_todos_guard
  BEFORE UPDATE ON teachers.staff_todos
  FOR EACH ROW EXECUTE FUNCTION teachers.staff_todos_guard();

-- ─── Backfill: give mixed batches one owner ───────────────────────────────────
-- Same as 20261129130000. Runs after the assigned_by backfill above, so
-- assigned_by keeps whoever actually added each copy, and after the update
-- guard is in place (it lets migration writes through: no auth.uid()).
UPDATE teachers.staff_todos t
   SET created_by = o.owner
  FROM (
    SELECT DISTINCT ON (batch_id) batch_id, created_by AS owner
      FROM teachers.staff_todos
     ORDER BY batch_id, created_at, id
  ) o
 WHERE t.batch_id = o.batch_id
   AND t.created_by IS DISTINCT FROM o.owner;

-- ─── Insert policy: assigned_by is the caller; created_by may be the owner ──
-- RLS checks the row after the guard has set both columns.
DROP POLICY IF EXISTS "staff_insert_staff_todos" ON teachers.staff_todos;

CREATE POLICY "staff_insert_staff_todos"
  ON teachers.staff_todos
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_staff()
    AND assigned_by = auth.uid()
    AND (created_by = auth.uid() OR public.is_super_admin())
    AND is_deleted = false
    AND EXISTS (
      SELECT 1 FROM admin.users u
       WHERE u.id = assignee_id
         AND u.role IN ('teacher', 'super_admin')
    )
  );

-- ─── Push: compare the assignee to the acting user, not the batch owner ──────
DROP TRIGGER IF EXISTS "send-todo-notification" ON teachers.staff_todos;
CREATE TRIGGER "send-todo-notification"
  AFTER INSERT ON teachers.staff_todos
  FOR EACH ROW
  WHEN (
    NEW.assignee_id IS DISTINCT FROM COALESCE(NEW.assigned_by, NEW.created_by)
    AND NEW.is_deleted = false
  )
  EXECUTE FUNCTION private.notify_edge_function('send-todo-notification');
