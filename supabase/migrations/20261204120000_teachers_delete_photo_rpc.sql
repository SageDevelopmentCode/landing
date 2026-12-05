-- Teacher photos: soft delete through an RPC.
--
-- The mobile app soft-deleted photos with a plain UPDATE (is_deleted = true).
-- Postgres checks the updated row against the SELECT policy too, and
-- teacher_photos_select only allows is_deleted = false rows, so every delete
-- failed with "new row violates row-level security policy for table photos".
-- Super admins also have no SELECT policy on teachers.photos, so their deletes
-- of other teachers' photos matched no rows.
--
-- This function does the soft delete for the photo's owner or a super admin,
-- keeps deleted photos hidden by RLS, and returns the storage path so the
-- caller can remove the file.

CREATE OR REPLACE FUNCTION teachers.delete_photo(p_photo_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = teachers, public
AS $$
DECLARE
  v_storage_path text;
BEGIN
  UPDATE teachers.photos
  SET is_deleted = true,
      updated_at = now()
  WHERE id = p_photo_id
    AND is_deleted = false
    AND (teacher_id = auth.uid() OR public.is_super_admin())
  RETURNING storage_path INTO v_storage_path;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo not found or permission denied'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN v_storage_path;
END;
$$;

ALTER FUNCTION teachers.delete_photo(uuid) OWNER TO postgres;

REVOKE ALL ON FUNCTION teachers.delete_photo(uuid) FROM public;
GRANT EXECUTE ON FUNCTION teachers.delete_photo(uuid) TO authenticated;
