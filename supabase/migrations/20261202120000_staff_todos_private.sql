-- Staff to-dos: private to-dos for super admins.
--
-- A super admin can mark a to-do private. Private rows are only visible to
-- super admins (RLS on SELECT and UPDATE), only a super admin can create or
-- flag one, and every copy must be assigned to a super admin, so nobody is
-- given a to-do they cannot see. Teachers' lists, counts and the To-Dos tab
-- badge all read through RLS, so private rows never reach a teacher's app.
--
-- A copy added to a private batch is private too (insert guard), so an older
-- app that never sends is_private can't add a public copy of a private to-do.

-- ─── Column ────────────────────────────────────────────────────────────────────
ALTER TABLE teachers.staff_todos
  ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT false;

-- ─── Read: private rows are for super admins only ─────────────────────────────
DROP POLICY IF EXISTS "staff_select_staff_todos" ON teachers.staff_todos;

CREATE POLICY "staff_select_staff_todos"
  ON teachers.staff_todos
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    AND (NOT is_private OR public.is_super_admin())
  );

-- ─── Update: teachers can't touch private rows or make a row private ─────────
DROP POLICY IF EXISTS "staff_update_staff_todos" ON teachers.staff_todos;

CREATE POLICY "staff_update_staff_todos"
  ON teachers.staff_todos
  FOR UPDATE TO authenticated
  USING (
    public.is_staff()
    AND is_deleted = false
    AND (NOT is_private OR public.is_super_admin())
  )
  WITH CHECK (
    public.is_staff()
    AND (NOT is_private OR public.is_super_admin())
  );

-- ─── Insert: only a super admin adds private copies, and only for super admins
-- Same checks as 20261129150000, plus the private rule.
DROP POLICY IF EXISTS "staff_insert_staff_todos" ON teachers.staff_todos;

CREATE POLICY "staff_insert_staff_todos"
  ON teachers.staff_todos
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_staff()
    AND assigned_by = auth.uid()
    AND (created_by = auth.uid() OR public.is_super_admin())
    AND is_deleted = false
    AND (NOT is_private OR public.is_super_admin())
    AND EXISTS (
      SELECT 1 FROM admin.users u
       WHERE u.id = assignee_id
         AND u.role IN ('teacher', 'super_admin')
         AND (NOT is_private OR u.role = 'super_admin')
    )
  );

-- ─── Insert guard: a copy joining a private batch is private ─────────────────
-- Same as 20261129150000, plus the privacy rule. Older apps read private rows
-- (as a super admin) but insert new copies without is_private, so the column
-- default (false) would publish the title and notes to a teacher. Inheriting
-- the batch's privacy here makes the insert policy reject that copy instead.
-- Only live copies count: the app makes a batch public by patching those.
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

    IF EXISTS (
      SELECT 1 FROM teachers.staff_todos t
       WHERE t.batch_id = NEW.batch_id
         AND t.is_private
         AND NOT t.is_deleted
    ) THEN
      NEW.is_private := true;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION teachers.staff_todos_insert_guard() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS staff_todos_insert_guard ON teachers.staff_todos;
CREATE TRIGGER staff_todos_insert_guard
  BEFORE INSERT ON teachers.staff_todos
  FOR EACH ROW EXECUTE FUNCTION teachers.staff_todos_insert_guard();

-- ─── Update guard: is_private is an owner / super admin edit, and a private
-- row must stay with a super admin ───────────────────────────────────────────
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

  IF NEW.is_private
     AND (NEW.is_private IS DISTINCT FROM OLD.is_private OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id)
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

DROP TRIGGER IF EXISTS staff_todos_guard ON teachers.staff_todos;
CREATE TRIGGER staff_todos_guard
  BEFORE UPDATE ON teachers.staff_todos
  FOR EACH ROW EXECUTE FUNCTION teachers.staff_todos_guard();
