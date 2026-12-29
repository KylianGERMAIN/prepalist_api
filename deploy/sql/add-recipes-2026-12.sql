-- Nouvelles recettes du catalogue (user_id NULL, PUBLISHED), quantités pour une portion.
-- Idempotent : une recette, un ingrédient ou un lien déjà présent n'est pas recréé.
BEGIN;

INSERT INTO ingredients (name, default_unit, aisle) VALUES
  ('Gnocchis', 'g', 'DAIRY'),
  ('Pâte à pizza', 'rouleau', 'DAIRY'),
  ('Poireau', 'pièce', 'PRODUCE'),
  ('Fromage à fondue', 'g', 'CHEESE_DELI'),
  ('Saucisson', 'g', 'CHEESE_DELI'),
  ('Comté', 'g', 'CHEESE_DELI'),
  ('Baguette', 'pièce', 'BAKERY')
ON CONFLICT (lower(name)) WHERE user_id IS NULL DO NOTHING;

CREATE TEMP TABLE new_meals (name text, tags text[]) ON COMMIT DROP;
INSERT INTO new_meals VALUES
  ('Pâtes au saumon fumé & crème', ARRAY['rapide', 'pâtes']),
  ('One pot pasta tomate-chorizo', ARRAY['rapide', 'pâtes']),
  ('Gnocchis poêlés, crème & lardons', ARRAY['rapide']),
  ('Riz sauté au thon & œuf', ARRAY['rapide']),
  ('Gratin de pâtes jambon-fromage', ARRAY['four', 'pâtes']),
  ('Croque-monsieur gratiné au four', ARRAY['four']),
  ('Pommes de terre farcies au reblochon', ARRAY['four', 'hiver']),
  ('Wrap poulet César', ARRAY['rapide', 'froid']),
  ('Club sandwich poulet-jambon', ARRAY['rapide', 'froid']),
  ('Burrito bowl', ARRAY['rapide']),
  ('Fondue savoyarde', ARRAY['convivial', 'hiver']),
  ('Planche apéro dînatoire', ARRAY['convivial', 'froid']),
  ('Tarte flambée', ARRAY['four', 'tarte']),
  ('Quiche jambon-fromage', ARRAY['four', 'tarte']),
  ('Quiche poireaux-lardons', ARRAY['four', 'tarte']),
  ('Quiche courgette-chèvre', ARRAY['four', 'tarte', 'végétarien']),
  ('Tarte chorizo-poivron', ARRAY['four', 'tarte']),
  ('Tarte tartiflette', ARRAY['four', 'tarte', 'hiver']);

INSERT INTO meals (name, tags, status, user_id)
SELECT n.name, n.tags, 'PUBLISHED', NULL
FROM new_meals n
WHERE NOT EXISTS (SELECT 1 FROM meals m WHERE m.name = n.name AND m.user_id IS NULL);

-- Les tartes existantes rejoignent la rotation « une tarte par semaine ».
UPDATE meals SET tags = array_append(tags, 'tarte')
WHERE user_id IS NULL AND NOT 'tarte' = ANY(tags) AND name IN (
  'Quiche lorraine', 'Quiche lorraine & riz', 'Quiche au thon',
  'Tarte tomate-moutarde', 'Tarte chèvre, miel & oignons, salade'
);

CREATE TEMP TABLE fill (meal text, ingredient text, quantity numeric, unit text) ON COMMIT DROP;
INSERT INTO fill VALUES
  ('Pâtes au saumon fumé & crème', 'Pâtes', 80, 'g'),
  ('Pâtes au saumon fumé & crème', 'Saumon fumé', 2, 'tranche'),
  ('Pâtes au saumon fumé & crème', 'Crème fraîche', 50, 'ml'),
  ('One pot pasta tomate-chorizo', 'Pâtes', 80, 'g'),
  ('One pot pasta tomate-chorizo', 'Chorizo', 40, 'g'),
  ('One pot pasta tomate-chorizo', 'Tomate concassée', 150, 'g'),
  ('One pot pasta tomate-chorizo', 'Oignon', 0.25, 'pièce'),
  ('Gnocchis poêlés, crème & lardons', 'Gnocchis', 200, 'g'),
  ('Gnocchis poêlés, crème & lardons', 'Crème fraîche', 50, 'ml'),
  ('Gnocchis poêlés, crème & lardons', 'Lardons fumés', 50, 'g'),
  ('Gnocchis poêlés, crème & lardons', 'Parmesan', 15, 'g'),
  ('Riz sauté au thon & œuf', 'Riz', 70, 'g'),
  ('Riz sauté au thon & œuf', 'Thon', 1, 'boîte'),
  ('Riz sauté au thon & œuf', 'Œuf', 1, 'pièce'),
  ('Riz sauté au thon & œuf', 'Oignon', 0.25, 'pièce'),
  ('Riz sauté au thon & œuf', 'Sauce soja', 15, 'ml'),
  ('Gratin de pâtes jambon-fromage', 'Pâtes', 80, 'g'),
  ('Gratin de pâtes jambon-fromage', 'Jambon blanc', 2, 'tranche'),
  ('Gratin de pâtes jambon-fromage', 'Crème fraîche', 50, 'ml'),
  ('Gratin de pâtes jambon-fromage', 'Gruyère', 40, 'g'),
  ('Croque-monsieur gratiné au four', 'Pain de mie', 3, 'tranche'),
  ('Croque-monsieur gratiné au four', 'Jambon blanc', 2, 'tranche'),
  ('Croque-monsieur gratiné au four', 'Gruyère', 40, 'g'),
  ('Croque-monsieur gratiné au four', 'Lait', 100, 'ml'),
  ('Croque-monsieur gratiné au four', 'Farine', 10, 'g'),
  ('Croque-monsieur gratiné au four', 'Beurre', 10, 'g'),
  ('Pommes de terre farcies au reblochon', 'Pomme de terre', 300, 'g'),
  ('Pommes de terre farcies au reblochon', 'Lardons fumés', 40, 'g'),
  ('Pommes de terre farcies au reblochon', 'Crème fraîche', 30, 'ml'),
  ('Pommes de terre farcies au reblochon', 'Reblochon', 0.2, 'pièce'),
  ('Wrap poulet César', 'Tortilla', 2, 'pièce'),
  ('Wrap poulet César', 'Blanc de poulet', 120, 'g'),
  ('Wrap poulet César', 'Laitue', 3, 'feuille'),
  ('Wrap poulet César', 'Sauce césar', 20, 'ml'),
  ('Wrap poulet César', 'Parmesan', 10, 'g'),
  ('Club sandwich poulet-jambon', 'Pain de mie', 3, 'tranche'),
  ('Club sandwich poulet-jambon', 'Blanc de poulet', 80, 'g'),
  ('Club sandwich poulet-jambon', 'Jambon blanc', 1, 'tranche'),
  ('Club sandwich poulet-jambon', 'Laitue', 2, 'feuille'),
  ('Club sandwich poulet-jambon', 'Tomate', 0.5, 'pièce'),
  ('Club sandwich poulet-jambon', 'Mayonnaise', 15, 'g'),
  ('Burrito bowl', 'Riz', 70, 'g'),
  ('Burrito bowl', 'Bœuf haché', 100, 'g'),
  ('Burrito bowl', 'Maïs', 0.25, 'boîte'),
  ('Burrito bowl', 'Avocat', 0.5, 'pièce'),
  ('Burrito bowl', 'Cheddar', 0.25, 'pièce'),
  ('Burrito bowl', 'Tomate', 0.5, 'pièce'),
  ('Fondue savoyarde', 'Fromage à fondue', 200, 'g'),
  ('Fondue savoyarde', 'Baguette', 0.5, 'pièce'),
  ('Fondue savoyarde', 'Ail', 1, 'gousse'),
  ('Fondue savoyarde', 'Vin blanc', 50, 'ml'),
  ('Planche apéro dînatoire', 'Jambon de pays', 3, 'tranche'),
  ('Planche apéro dînatoire', 'Saucisson', 50, 'g'),
  ('Planche apéro dînatoire', 'Comté', 50, 'g'),
  ('Planche apéro dînatoire', 'Baguette', 0.5, 'pièce'),
  ('Planche apéro dînatoire', 'Cornichon', 4, 'pièce'),
  ('Tarte flambée', 'Pâte à pizza', 0.25, 'rouleau'),
  ('Tarte flambée', 'Crème fraîche', 40, 'ml'),
  ('Tarte flambée', 'Lardons fumés', 50, 'g'),
  ('Tarte flambée', 'Oignon', 0.5, 'pièce'),
  ('Quiche jambon-fromage', 'Pâte brisée', 0.25, 'rouleau'),
  ('Quiche jambon-fromage', 'Jambon blanc', 2, 'tranche'),
  ('Quiche jambon-fromage', 'Œuf', 1, 'pièce'),
  ('Quiche jambon-fromage', 'Crème fraîche', 60, 'ml'),
  ('Quiche jambon-fromage', 'Gruyère', 30, 'g'),
  ('Quiche poireaux-lardons', 'Pâte brisée', 0.25, 'rouleau'),
  ('Quiche poireaux-lardons', 'Poireau', 0.5, 'pièce'),
  ('Quiche poireaux-lardons', 'Lardons fumés', 40, 'g'),
  ('Quiche poireaux-lardons', 'Œuf', 1, 'pièce'),
  ('Quiche poireaux-lardons', 'Crème fraîche', 50, 'ml'),
  ('Quiche courgette-chèvre', 'Pâte brisée', 0.25, 'rouleau'),
  ('Quiche courgette-chèvre', 'Courgette', 0.5, 'pièce'),
  ('Quiche courgette-chèvre', 'Bûche de chèvre', 40, 'g'),
  ('Quiche courgette-chèvre', 'Œuf', 1, 'pièce'),
  ('Quiche courgette-chèvre', 'Crème fraîche', 50, 'ml'),
  ('Tarte chorizo-poivron', 'Pâte feuilletée', 0.25, 'rouleau'),
  ('Tarte chorizo-poivron', 'Chorizo', 40, 'g'),
  ('Tarte chorizo-poivron', 'Poivron', 0.5, 'pièce'),
  ('Tarte chorizo-poivron', 'Œuf', 1, 'pièce'),
  ('Tarte chorizo-poivron', 'Crème fraîche', 40, 'ml'),
  ('Tarte tartiflette', 'Pâte brisée', 0.25, 'rouleau'),
  ('Tarte tartiflette', 'Pomme de terre', 150, 'g'),
  ('Tarte tartiflette', 'Lardons fumés', 40, 'g'),
  ('Tarte tartiflette', 'Oignon', 0.25, 'pièce'),
  ('Tarte tartiflette', 'Reblochon', 0.2, 'pièce'),
  ('Tarte tartiflette', 'Crème fraîche', 30, 'ml');

INSERT INTO meal_ingredients (meal_id, ingredient_id, quantity, unit)
SELECT m.id, i.id, f.quantity, f.unit::unit_enum
FROM fill f
JOIN meals m ON m.name = f.meal AND m.user_id IS NULL
JOIN ingredients i ON i.name = f.ingredient AND i.user_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meal_ingredients mi WHERE mi.meal_id = m.id AND mi.ingredient_id = i.id
);

-- Les jointures par nom perdent une ligne en silence sur une faute de frappe : on vérifie.
DO $$
DECLARE missing text;
BEGIN
  SELECT string_agg(f.meal || ' / ' || f.ingredient, ', ') INTO missing
  FROM fill f
  WHERE NOT EXISTS (
    SELECT 1 FROM meal_ingredients mi
    JOIN meals m ON m.id = mi.meal_id JOIN ingredients i ON i.id = mi.ingredient_id
    WHERE m.name = f.meal AND m.user_id IS NULL AND i.name = f.ingredient
  );
  IF missing IS NOT NULL THEN RAISE EXCEPTION 'Liens non créés : %', missing; END IF;
END $$;

COMMIT;
