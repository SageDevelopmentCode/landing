-- Per-child full-time tuition rate (mirrors use_updated_homeschool_pricing).
-- Two steps on purpose: every application that exists now gets false (founding
-- rate), and every application created afterwards defaults to true (new rate).
ALTER TABLE parent_app.applications
  ADD COLUMN IF NOT EXISTS use_updated_tuition_pricing boolean NOT NULL DEFAULT false;

ALTER TABLE parent_app.applications
  ALTER COLUMN use_updated_tuition_pricing SET DEFAULT true;
