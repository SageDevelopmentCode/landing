-- Turn on Row Level Security for five tables Supabase flagged with RLS off.
--
-- student_health_info, student_medication_plan and help_requests already had
-- SELECT/INSERT grants to `authenticated` plus scoped policies, but with RLS off
-- the policies did nothing: any signed-in user could read every row.
-- Turning RLS on makes those existing policies take effect.
--
-- The web app reaches all five tables through the service role (bypasses RLS);
-- only the mobile app reads them with the user's own session.

ALTER TABLE parent_app.student_health_info     ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_app.student_medication_plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_app.student_medications     ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.help_requests                ENABLE ROW LEVEL SECURITY;
-- Service role only: no grants to anon/authenticated and no policies, on purpose.
ALTER TABLE email_logs.sends                   ENABLE ROW LEVEL SECURITY;

-- student_medications: the mobile medication-plan screen reads it with the
-- user's session, but `authenticated` had no SELECT grant. Give it the same
-- read access as student_medication_plan (parent, active grantee, super admin).
GRANT SELECT ON parent_app.student_medications TO authenticated;

CREATE POLICY "Parents can read own medications"
  ON parent_app.student_medications
  FOR SELECT TO authenticated
  USING (parent_id = auth.uid());

CREATE POLICY "Active grantee can view owner medications"
  ON parent_app.student_medications
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM parent_app.dashboard_access_grants g
    WHERE g.owner_id = student_medications.parent_id
      AND g.grantee_id = auth.uid()
      AND g.status = 'active'
  ));

CREATE POLICY super_admin_select_student_medications
  ON parent_app.student_medications
  FOR SELECT TO authenticated
  USING (public.is_super_admin());
