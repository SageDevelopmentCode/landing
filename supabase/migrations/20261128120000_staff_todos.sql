-- ============================================
-- TEACHERS SCHEMA — Staff to-dos (staff app → More → To-Dos)
-- ============================================
-- One list per staff member. Any staff member can add a to-do for anyone.
-- Assigning one to-do to several people creates one row per person, linked by
-- batch_id, so each person ticks off their own copy.
--
-- Permissions:
--   • every staff member (public.is_staff()) can read and tick/untick any to-do
--   • only the creator or a super admin can edit or (soft) delete one; enforced
--     by the guard trigger below, because RLS can't restrict columns
--   • no hard deletes: rows are soft-deleted with is_deleted

CREATE TABLE IF NOT EXISTS teachers.staff_todos (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id      UUID        NOT NULL DEFAULT gen_random_uuid(),
  assignee_id   UUID        NOT NULL REFERENCES admin.users (id) ON DELETE CASCADE,
  title         TEXT        NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  notes         TEXT        CHECK (notes IS NULL OR char_length(notes) <= 2000),
  due_date      DATE,
  is_priority   BOOLEAN     NOT NULL DEFAULT false,
  completed_at  TIMESTAMPTZ,
  completed_by  UUID        REFERENCES admin.users (id) ON DELETE SET NULL,
  created_by    UUID        NOT NULL DEFAULT auth.uid() REFERENCES admin.users (id) ON DELETE CASCADE,
  is_deleted    BOOLEAN     NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_todos_assignee
  ON teachers.staff_todos (assignee_id)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_staff_todos_batch
  ON teachers.staff_todos (batch_id);

CREATE TRIGGER set_staff_todos_updated_at
  BEFORE UPDATE ON teachers.staff_todos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ─── Guard: anyone ticks, only the creator / a super admin edits ──────────────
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

CREATE TRIGGER staff_todos_guard
  BEFORE UPDATE ON teachers.staff_todos
  FOR EACH ROW EXECUTE FUNCTION teachers.staff_todos_guard();

-- ─── RLS ───────────────────────────────────────────────────────────────────────
ALTER TABLE teachers.staff_todos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff_select_staff_todos"
  ON teachers.staff_todos
  FOR SELECT TO authenticated
  USING (public.is_staff() AND is_deleted = false);

CREATE POLICY "staff_insert_staff_todos"
  ON teachers.staff_todos
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_staff()
    AND created_by = auth.uid()
    AND is_deleted = false
    AND EXISTS (
      SELECT 1 FROM admin.users u
       WHERE u.id = assignee_id
         AND u.role IN ('teacher', 'super_admin')
    )
  );

-- USING only sees live rows, so a soft-deleted row can't be edited again;
-- WITH CHECK allows the update that sets is_deleted = true.
CREATE POLICY "staff_update_staff_todos"
  ON teachers.staff_todos
  FOR UPDATE TO authenticated
  USING (public.is_staff() AND is_deleted = false)
  WITH CHECK (public.is_staff());

GRANT SELECT, INSERT, UPDATE ON teachers.staff_todos TO authenticated;
GRANT ALL ON teachers.staff_todos TO service_role;

-- ─── Push: tell the assignee someone gave them a to-do ────────────────────────
-- Same Vault/webhook-secret helper as the other notification triggers
-- (20261123120000_notification_triggers_use_vault.sql). One row per assignee,
-- so each person gets their own push; nobody is pushed for their own to-dos.
DROP TRIGGER IF EXISTS "send-todo-notification" ON teachers.staff_todos;
CREATE TRIGGER "send-todo-notification"
  AFTER INSERT ON teachers.staff_todos
  FOR EACH ROW
  WHEN (NEW.assignee_id <> NEW.created_by AND NEW.is_deleted = false)
  EXECUTE FUNCTION private.notify_edge_function('send-todo-notification');

-- ─── Undo a delete ─────────────────────────────────────────────────────────────
-- The read policy hides soft-deleted rows, so a plain UPDATE can't find them
-- again. This restores rows the caller created (or any, for a super admin).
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
     AND (t.created_by = auth.uid() OR public.is_super_admin());

  GET DIAGNOSTICS restored = ROW_COUNT;
  RETURN restored;
END;
$$;

REVOKE ALL ON FUNCTION teachers.restore_staff_todos(UUID[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION teachers.restore_staff_todos(UUID[]) TO authenticated;
