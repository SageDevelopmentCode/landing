-- Staff to-dos: notifications name the person who added the copy.
--
-- created_by is the batch owner (edit, delete, undo). The insert guard stamps
-- every new copy with that owner, so the push trigger was treating the owner
-- as the sender. A super admin adding the owner to their own batch was skipped
-- (assignee_id = created_by), and everyone else saw the owner's name.
--
-- assigned_by is the acting user. The insert guard forces it to auth.uid().
-- The push fires when the assignee is not that person, and the edge function
-- reads assigned_by for the title. Existing rows fall back to created_by,
-- which is the only sender we can still recover.

-- ─── Column ────────────────────────────────────────────────────────────────────
ALTER TABLE teachers.staff_todos
  ADD COLUMN assigned_by UUID REFERENCES admin.users (id) ON DELETE SET NULL;

UPDATE teachers.staff_todos
   SET assigned_by = created_by
 WHERE assigned_by IS NULL;

-- ─── Guard: stamp the acting user, then the batch owner ───────────────────────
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
