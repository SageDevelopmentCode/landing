-- Full-day tour blocks for every day in December 2026.
-- Skips dates that already have a non-recurring full-day block (Fri/Sat).
INSERT INTO marketing.tour_unavailability (unavailable_date, unavailable_time, reason, is_recurring)
SELECT d::date, NULL, 'No campus tours (December)', false
FROM generate_series('2026-12-01'::date, '2026-12-31'::date, '1 day') AS d
WHERE NOT EXISTS (
  SELECT 1
  FROM marketing.tour_unavailability u
  WHERE u.unavailable_date = d
    AND u.unavailable_time IS NULL
    AND u.is_recurring = false
);
