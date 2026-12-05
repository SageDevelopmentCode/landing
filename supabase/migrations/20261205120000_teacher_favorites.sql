-- ============================================
-- TEACHERS SCHEMA — Teacher Favorites (the "little gift guide")
-- ============================================
-- One row per teacher with their answers to the "favorite things" form. Until
-- now the answers lived as static copies in the mobile app and the web parent
-- Home; staff can now edit them from the staff app (Teacher Favorites → Edit).
--
-- favorites is an object of lists keyed by question:
--   drink, food, sweet, snack, shop, colors, scents, flowers, hobbies,
--   giftCards, noThanks
-- wish is the free-text "would make my day" answer.
--
-- Permissions:
--   • any signed-in user (parents and staff) can read
--   • a teacher can update their own row; a super admin can update any row
--   • only favorites and wish are updatable (column grant); no inserts or
--     deletes from the app, so the list is exactly the seeded teachers

CREATE TABLE IF NOT EXISTS teachers.teacher_favorites (
  user_id     UUID        PRIMARY KEY REFERENCES admin.users (id) ON DELETE CASCADE,
  sort_order  INTEGER     NOT NULL DEFAULT 100,
  favorites   JSONB       NOT NULL DEFAULT '{}'::jsonb,
  wish        TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by  UUID        REFERENCES admin.users (id) ON DELETE SET NULL
);

-- ─── Shape check ──────────────────────────────────────────────────────────────
-- Known keys only; each value a list of 1–12 non-empty strings of ≤ 80 chars.
-- CASE keeps the array functions from running on non-arrays.
CREATE OR REPLACE FUNCTION teachers.valid_teacher_favorites(f jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT jsonb_typeof(f) = 'object'
     AND NOT EXISTS (
       SELECT 1
         FROM jsonb_each(f) AS e(k, v)
        WHERE CASE
                WHEN e.k NOT IN ('drink', 'food', 'sweet', 'snack', 'shop', 'colors',
                                 'scents', 'flowers', 'hobbies', 'giftCards', 'noThanks')
                  THEN true
                WHEN jsonb_typeof(e.v) <> 'array' THEN true
                WHEN jsonb_array_length(e.v) > 12 THEN true
                ELSE EXISTS (
                  SELECT 1
                    FROM jsonb_array_elements(e.v) AS x(item)
                   WHERE CASE
                           WHEN jsonb_typeof(x.item) <> 'string' THEN true
                           ELSE char_length(btrim(x.item #>> '{}')) NOT BETWEEN 1 AND 80
                         END
                )
              END
     );
$$;

ALTER TABLE teachers.teacher_favorites
  DROP CONSTRAINT IF EXISTS teacher_favorites_shape,
  ADD CONSTRAINT teacher_favorites_shape CHECK (teachers.valid_teacher_favorites(favorites)),
  DROP CONSTRAINT IF EXISTS teacher_favorites_wish_len,
  ADD CONSTRAINT teacher_favorites_wish_len CHECK (wish IS NULL OR char_length(wish) <= 500);

-- ─── Stamp who changed it ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION teachers.teacher_favorites_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.updated_by := COALESCE(auth.uid(), NEW.updated_by);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS teacher_favorites_stamp ON teachers.teacher_favorites;
CREATE TRIGGER teacher_favorites_stamp
  BEFORE UPDATE ON teachers.teacher_favorites
  FOR EACH ROW EXECUTE FUNCTION teachers.teacher_favorites_stamp();

-- ─── RLS ───────────────────────────────────────────────────────────────────────
ALTER TABLE teachers.teacher_favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "read_teacher_favorites" ON teachers.teacher_favorites;
CREATE POLICY "read_teacher_favorites"
  ON teachers.teacher_favorites
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "owner_or_admin_update_teacher_favorites" ON teachers.teacher_favorites;
CREATE POLICY "owner_or_admin_update_teacher_favorites"
  ON teachers.teacher_favorites
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());

REVOKE ALL ON teachers.teacher_favorites FROM anon, authenticated;
GRANT SELECT ON teachers.teacher_favorites TO authenticated;
GRANT UPDATE (favorites, wish) ON teachers.teacher_favorites TO authenticated;
GRANT ALL ON teachers.teacher_favorites TO service_role;

-- ─── Seed: the answers from the original form ─────────────────────────────────
INSERT INTO teachers.teacher_favorites (user_id, sort_order, favorites, wish)
SELECT u.id, v.sort_order, v.favorites::jsonb, v.wish
  FROM (VALUES
    ('Edith DeLuna', 1, $json${
      "drink": ["Vanilla latte with oat milk"],
      "food": ["Ramen Tatsu-Ya", "Buddy’s Burger"],
      "sweet": ["Chocolate croissant", "Kit Kat"],
      "snack": ["Strawberry cereal bar"],
      "shop": ["Hobby Lobby", "Target", "Walmart", "H-E-B", "Ulta"],
      "colors": ["Buttery yellow", "Light pink"],
      "scents": ["Lavender", "Amber"],
      "flowers": ["Roses", "Chamomile"],
      "hobbies": ["Baking", "Hiking", "Shopping"],
      "giftCards": ["A regular Visa gift card"]
    }$json$, NULL),
    ('Joy Paige', 2, $json${
      "drink": ["Protein banana Matcha"],
      "food": ["Allday Pizza", "Flower Child", "Joi"],
      "sweet": ["Chocolate covered strawberries"],
      "snack": ["Sunflower seeds (no flowers, just salty)"],
      "shop": ["IKEA"],
      "flowers": ["Tulips!"],
      "hobbies": ["Running", "Pilates", "Learning how to play chess"],
      "giftCards": ["Anthropology!"]
    }$json$, NULL),
    ('Zelinda Melo', 3, $json${
      "drink": ["Pan tostado", "Coconut iced latte", "A chai from anywhere!", "Teapioca"],
      "food": ["Chick-fil-A", "Cava", "Chipotle", "Hat Creek", "Frozen yogurt!!!"],
      "sweet": ["Anything sour or spicy", "72% dark chocolate"],
      "snack": ["Popcorn"],
      "shop": ["Amazon", "Local gift shops", "Hobby Lobby"],
      "colors": ["Sage green"],
      "scents": ["Earthy", "Sandalwood", "Jasmine", "Frankincense"],
      "flowers": ["Tulips", "Zinnias", "Poppies", "Cosmos"],
      "hobbies": ["Being near a body of water", "Hiking"],
      "giftCards": ["Any!"],
      "noThanks": ["Mugs", "Sticky notes", "Bracelets", "Trinkets"]
    }$json$, 'Something intentional!'),
    ('Julius Cecilia', 4, $json${
      "drink": ["Milk tea boba"],
      "food": ["Chipotle"],
      "snack": ["Protein bars"],
      "shop": ["Amazon"],
      "colors": ["Black"],
      "scents": ["Citrus"],
      "hobbies": ["Working out"],
      "giftCards": ["Amazon"],
      "noThanks": ["Lotion", "Candles"]
    }$json$, NULL),
    ('Sabrina Obnamia', 5, $json${
      "drink": ["Olipop", "Iced sugar free vanilla oat milk latte"],
      "food": ["Chipotle", "Cava", "Poke Works"],
      "sweet": ["Hu dark chocolate bites", "Unreal dark chocolate"],
      "snack": ["Beef jerky", "Beef sticks", "Greek yogurt pouches (Siggi’s / Once Upon a Farm / Stonyfield)"],
      "colors": ["Light pink"],
      "scents": ["Any natural fresh scents (no artificial fragrances)"],
      "hobbies": ["Biking & swimming"]
    }$json$, 'A kind note! I would love to hear if there is anything positive that I have been able to cultivate into your families’ lives.')
  ) AS v (full_name, sort_order, favorites, wish)
  -- Staff roles only: parent test accounts can share a teacher's name.
  JOIN admin.users u
    ON u.full_name = v.full_name
   AND u.role IN ('teacher', 'super_admin')
ON CONFLICT (user_id) DO NOTHING;
