-- Linked accounts (active dashboard access grantees) could set a child's
-- default participation level (insert/update were opened up in
-- 20261205130000_grantee_full_parity.sql) but not clear it: the delete policy
-- still only allowed the owner, so "no default" silently deleted zero rows.

drop policy if exists "parent can delete own defaults"
  on parent_app.student_default_preferences;

create policy "parent can delete own defaults"
  on parent_app.student_default_preferences
  for delete
  to authenticated
  using (parent_app.can_act_as_parent(parent_id));
