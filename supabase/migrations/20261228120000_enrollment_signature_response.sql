-- A typed answer saved together with a signature. First used by the Risky Play
-- Acknowledgment ("Health conditions or physical limits to know about").
-- Existing rows and other forms leave it empty. The table's access rules cover it.
alter table parent_app.enrollment_signatures
  add column if not exists response text;

comment on column parent_app.enrollment_signatures.response is
  'Answer typed on the form being signed, when that form asks a question.';
