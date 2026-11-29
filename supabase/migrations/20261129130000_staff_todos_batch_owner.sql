-- Staff to-dos: one owner per batch.
--
-- Editing a shared to-do patches every copy in its batch, and the update guard
-- only lets the row's creator (or a super admin) change it. When a super admin
-- added someone to another person's to-do, the new copy was owned by the admin,
-- so the original creator could no longer save shared edits, "Delete for
-- everyone", or Undo that delete.
--
-- Now every copy in a batch carries the batch owner's created_by:
--   • a BEFORE INSERT guard stamps new copies with the existing batch owner,
--     and only the owner or a super admin may add to an existing batch
--   • the insert policy lets a super admin's insert carry the owner's id
--   • existing mixed batches are backfilled to their first creator

-- ─── Guard: new copies join the batch under its owner ─────────────────────────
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
    RETURN NEW;
  END IF;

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

DROP TRIGGER IF EXISTS staff_todos_insert_guard ON teachers.staff_todos;
CREATE TRIGGER staff_todos_insert_guard
  BEFORE INSERT ON teachers.staff_todos
  FOR EACH ROW EXECUTE FUNCTION teachers.staff_todos_insert_guard();

-- ─── Insert policy: a super admin's copy may carry the batch owner ────────────
-- RLS checks the row after the guard has set created_by.
DROP POLICY IF EXISTS "staff_insert_staff_todos" ON teachers.staff_todos;

CREATE POLICY "staff_insert_staff_todos"
  ON teachers.staff_todos
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_staff()
    AND (created_by = auth.uid() OR public.is_super_admin())
    AND is_deleted = false
    AND EXISTS (
      SELECT 1 FROM admin.users u
       WHERE u.id = assignee_id
         AND u.role IN ('teacher', 'super_admin')
    )
  );

-- ─── Backfill: give mixed batches one owner ───────────────────────────────────
UPDATE teachers.staff_todos t
   SET created_by = o.owner
  FROM (
    SELECT DISTINCT ON (batch_id) batch_id, created_by AS owner
      FROM teachers.staff_todos
     ORDER BY batch_id, created_at, id
  ) o
 WHERE t.batch_id = o.batch_id
   AND t.created_by IS DISTINCT FROM o.owner;
