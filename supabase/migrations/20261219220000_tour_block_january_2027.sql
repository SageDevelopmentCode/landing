-- Full-day tour blocks for every day in January 2027.
-- Skips dates that already have a non-recurring full-day block.
INSERT INTO marketing.tour_unavailability (unavailable_date, unavailable_time, reason, is_recurring)
SELECT d::date, NULL, 'No campus tours (January)', false
FROM generate_series('2027-01-01'::date, '2027-01-31'::date, '1 day') AS d
WHERE NOT EXISTS (
  SELECT 1
  FROM marketing.tour_unavailability u
  WHERE u.unavailable_date = d
    AND u.unavailable_time IS NULL
    AND u.is_recurring = false
);
