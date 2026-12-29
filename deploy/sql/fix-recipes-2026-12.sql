-- Nettoyage du catalogue de recettes : doublons d'ingrédients, rayons manquants,
-- noms, quantités ramenées à une portion, recettes vides remplies.
-- Ne touche que les recettes du catalogue (user_id IS NULL), jamais celles d'un compte.
-- Idempotent : chaque étape ne touche que l'état d'avant (ancien nom, ancienne valeur,
-- lien absent), un second passage ne change rien.
BEGIN;

-- 1. Doublons. FK_shopping_items_ingredient supprime en cascade : un dérivé du doublon
-- disparaît, puis revient au prochain recalcul du plan, sur l'ingrédient gardé.
CREATE TEMP TABLE merge_map (dup text, keeper text) ON COMMIT DROP;
INSERT INTO merge_map VALUES
  ('Oeufs', 'Œuf'), ('Œufs', 'Œuf'),
  ('Tomates', 'Tomate'),
  ('pommes de terre', 'Pomme de terre'),
  ('Tomates pelée', 'Tomate pelée'),
  ('Gruyère Rapé', 'Gruyère');

UPDATE meal_ingredients mi SET ingredient_id = k.id
FROM merge_map m
JOIN ingredients d ON d.name = m.dup AND d.user_id IS NULL
JOIN ingredients k ON k.name = m.keeper AND k.user_id IS NULL
WHERE mi.ingredient_id = d.id;

DELETE FROM ingredients WHERE user_id IS NULL AND name IN (SELECT dup FROM merge_map);
DELETE FROM ingredients i WHERE user_id IS NULL AND name = 'Eau'
  AND NOT EXISTS (SELECT 1 FROM meal_ingredients WHERE ingredient_id = i.id);

-- 2. Noms.
UPDATE ingredients SET name = 'Steak haché' WHERE user_id IS NULL AND name = 'Steack haché';
UPDATE ingredients SET name = 'Boîte petits pois carottes' WHERE user_id IS NULL AND name = 'Boite Petit pois carrotes';
UPDATE ingredients SET name = 'Boîte de cassoulet' WHERE user_id IS NULL AND name = 'boîte de cassoulet';
UPDATE ingredients SET name = 'Pain à hot dog' WHERE user_id IS NULL AND name = 'pain hot dog';

UPDATE meals SET name = 'Poke bowl au thon' WHERE name = 'Poke bawl' AND user_id IS NULL;
UPDATE meals SET name = 'Poulet & pommes de terre' WHERE name = 'Poulet Pomme de terrre' AND user_id IS NULL;
UPDATE meals SET name = 'Paupiette au parmesan' WHERE name = 'Paupiette au parmesan ' AND user_id IS NULL;
UPDATE meals SET name = 'Petits pois carottes & jambon' WHERE name = 'Petit pois carrotes jambon' AND user_id IS NULL;
UPDATE meals SET name = 'Pommes de terre sautées & jambon' WHERE name = 'Pomme de terre sautées et jambon' AND user_id IS NULL;
UPDATE meals SET name = 'Croque-monsieur & taboulé' WHERE name = 'croc monsieur taboulé' AND user_id IS NULL;
UPDATE meals SET name = 'Nouilles à la viande hachée' WHERE name = 'nouilles viande haché' AND user_id IS NULL;
UPDATE meals SET name = 'Tarte chèvre, miel & oignons, salade' WHERE name = 'Tarte salée au chèvre, miel et oignons, avec salade.' AND user_id IS NULL;
UPDATE meals SET name = 'Quiche lorraine & riz' WHERE name = 'Quiche lorraine riz' AND user_id IS NULL;
UPDATE meals SET name = 'Ha kao & riz' WHERE name = 'Ha Kao riz' AND user_id IS NULL;
UPDATE meals SET name = 'Porc à la crème & pâtes' WHERE name = 'Porc à la crème pâte' AND user_id IS NULL;

-- 3. Ingrédients nouveaux, pour les recettes vides.
INSERT INTO ingredients (name, default_unit, aisle) VALUES
  ('Cordon bleu', 'pièce', 'FROZEN'),
  ('Ha kao', 'pièce', 'FROZEN'),
  ('Pizza surgelée', 'pièce', 'FROZEN'),
  ('Concombre', 'pièce', 'PRODUCE'),
  ('Bûche de chèvre', 'g', 'CHEESE_DELI'),
  ('Miel', 'c.à.s', 'PANTRY_SWEET'),
  ('Taboulé', 'g', 'CHEESE_DELI')
ON CONFLICT (lower(name)) WHERE user_id IS NULL DO NOTHING;

-- 4. Rayons et unités par défaut.
UPDATE ingredients i SET aisle = v.aisle::aisle_enum
FROM (VALUES
  ('Aubergine', 'PRODUCE'), ('Courgette', 'PRODUCE'),
  ('Bagel', 'BAKERY'), ('Pain à burger', 'BAKERY'), ('Galette de sarrasin', 'BAKERY'),
  ('Cream cheese', 'DAIRY'),
  ('Gorgonzola', 'CHEESE_DELI'), ('Fromage à burger', 'CHEESE_DELI'),
  ('Steak haché', 'MEAT_FISH'), ('Porc', 'MEAT_FISH'), ('Poisson', 'MEAT_FISH'),
  ('Farces', 'MEAT_FISH'), ('Boulette de viande', 'MEAT_FISH'),
  ('Boîte petits pois carottes', 'PANTRY_SAVORY'), ('Boîte couscous', 'PANTRY_SAVORY'),
  ('Boîte de cassoulet', 'PANTRY_SAVORY'), ('Cornichon', 'PANTRY_SAVORY'),
  ('Crozets', 'PANTRY_SAVORY'), ('Croûtons', 'PANTRY_SAVORY'),
  ('Feuille de lasagne', 'PANTRY_SAVORY'), ('Mayonnaise', 'PANTRY_SAVORY'),
  ('Maïs', 'PANTRY_SAVORY'), ('Pois cassés', 'PANTRY_SAVORY'),
  ('Tomate pelée', 'PANTRY_SAVORY'), ('Tomates séchées', 'PANTRY_SAVORY'),
  ('Noix', 'PANTRY_SWEET'),
  ('Vin blanc', 'DRINKS')
) AS v(name, aisle)
WHERE i.name = v.name AND i.aisle IS DISTINCT FROM v.aisle::aisle_enum;

UPDATE ingredients SET default_unit = 'g' WHERE user_id IS NULL AND name = 'Tomate pelée' AND default_unit IS NULL;
UPDATE ingredients SET default_unit = 'pièce' WHERE user_id IS NULL AND name = 'Œuf' AND default_unit IS NULL;

-- 5. Quantités pour une portion, et lien du gruyère fusionné (1 « pièce » → 30 g).
CREATE TEMP TABLE qty_fix (meal text, ingredient text, quantity numeric, unit text) ON COMMIT DROP;
INSERT INTO qty_fix VALUES
  ('Burger maison', 'Pain à burger', 1, 'pièce'),
  ('Burger maison', 'Steak haché', 1, 'pièce'),
  ('Burger maison', 'Fromage à burger', 0.25, 'boîte'),
  ('Pommes de terre sautées & jambon', 'Pomme de terre', 250, 'g'),
  ('Pommes de terre sautées & jambon', 'Jambon blanc', 2, 'tranche'),
  ('Quesadillas au poulet et fromage', 'Pain tortilla', 0.25, 'boîte'),
  ('Paupiette au parmesan', 'Oignon', 0.25, 'pièce'),
  ('Galette Jambon Œuf', 'Gruyère', 30, 'g');

UPDATE meal_ingredients mi SET quantity = f.quantity, unit = f.unit::unit_enum
FROM qty_fix f
JOIN meals m ON m.name = f.meal AND m.user_id IS NULL
JOIN ingredients i ON i.name = f.ingredient AND i.user_id IS NULL
WHERE mi.meal_id = m.id AND mi.ingredient_id = i.id
  AND (mi.quantity IS DISTINCT FROM f.quantity OR mi.unit IS DISTINCT FROM f.unit::unit_enum);

-- 6. Recettes vides. « Soupe » reste vide : elle se fait avec ce qu'il y a à la maison.
CREATE TEMP TABLE fill (meal text, ingredient text, quantity numeric, unit text) ON COMMIT DROP;
INSERT INTO fill VALUES
  ('Cordon bleu & pâtes', 'Cordon bleu', 1, 'pièce'),
  ('Cordon bleu & pâtes', 'Pâtes', 80, 'g'),
  ('Ha kao & riz', 'Ha kao', 6, 'pièce'),
  ('Ha kao & riz', 'Riz', 60, 'g'),
  ('Oeufs au plat', 'Œuf', 2, 'pièce'),
  ('Oeufs au plat', 'Beurre', 5, 'g'),
  ('Pizza', 'Pizza surgelée', 1, 'pièce'),
  ('Poke bowl au thon', 'Riz', 70, 'g'),
  ('Poke bowl au thon', 'Thon', 1, 'boîte'),
  ('Poke bowl au thon', 'Avocat', 0.5, 'pièce'),
  ('Poke bowl au thon', 'Concombre', 0.25, 'pièce'),
  ('Poke bowl au thon', 'Maïs', 0.25, 'boîte'),
  ('Poke bowl au thon', 'Sauce soja', 15, 'ml'),
  ('Porc à la crème & pâtes', 'Porc', 1, 'pièce'),
  ('Porc à la crème & pâtes', 'Crème fraîche', 50, 'ml'),
  ('Porc à la crème & pâtes', 'Pâtes', 80, 'g'),
  ('Quiche au thon', 'Pâte brisée', 0.25, 'rouleau'),
  ('Quiche au thon', 'Thon', 0.5, 'boîte'),
  ('Quiche au thon', 'Œuf', 1, 'pièce'),
  ('Quiche au thon', 'Crème fraîche', 50, 'ml'),
  ('Quiche au thon', 'Gruyère', 30, 'g'),
  ('Quiche lorraine & riz', 'Pâte brisée', 0.25, 'rouleau'),
  ('Quiche lorraine & riz', 'Lardons fumés', 50, 'g'),
  ('Quiche lorraine & riz', 'Œuf', 1, 'pièce'),
  ('Quiche lorraine & riz', 'Crème fraîche', 60, 'ml'),
  ('Quiche lorraine & riz', 'Gruyère', 30, 'g'),
  ('Quiche lorraine & riz', 'Riz', 60, 'g'),
  ('Semoule saucisse', 'Semoule', 60, 'g'),
  ('Semoule saucisse', 'Saucisse', 2, 'pièce'),
  ('Tarte chèvre, miel & oignons, salade', 'Pâte feuilletée', 0.25, 'rouleau'),
  ('Tarte chèvre, miel & oignons, salade', 'Bûche de chèvre', 60, 'g'),
  ('Tarte chèvre, miel & oignons, salade', 'Miel', 1, 'c.à.s'),
  ('Tarte chèvre, miel & oignons, salade', 'Oignon', 0.5, 'pièce'),
  ('Tarte chèvre, miel & oignons, salade', 'Laitue', 3, 'feuille'),
  ('Croque-monsieur & taboulé', 'Pain de mie', 2, 'tranche'),
  ('Croque-monsieur & taboulé', 'Jambon blanc', 1, 'tranche'),
  ('Croque-monsieur & taboulé', 'Gruyère', 40, 'g'),
  ('Croque-monsieur & taboulé', 'Beurre', 10, 'g'),
  ('Croque-monsieur & taboulé', 'Taboulé', 150, 'g'),
  ('Nouilles à la viande hachée', 'Nouilles', 100, 'g'),
  ('Nouilles à la viande hachée', 'Bœuf haché', 100, 'g'),
  ('Nouilles à la viande hachée', 'Oignon', 0.5, 'pièce'),
  ('Nouilles à la viande hachée', 'Sauce soja', 15, 'ml');

INSERT INTO meal_ingredients (meal_id, ingredient_id, quantity, unit)
SELECT m.id, i.id, f.quantity, f.unit::unit_enum
FROM fill f
JOIN meals m ON m.name = f.meal AND m.user_id IS NULL
JOIN ingredients i ON i.name = f.ingredient AND i.user_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meal_ingredients mi WHERE mi.meal_id = m.id AND mi.ingredient_id = i.id
);

-- 7. Tags des recettes qui n'en ont aucun, pris dans le vocabulaire existant.
UPDATE meals m SET tags = v.tags
FROM (VALUES
  ('Burger maison', ARRAY['convivial']),
  ('Cordon bleu & pâtes', ARRAY['rapide', 'pâtes']),
  ('Couscous Rapidos', ARRAY['rapide']),
  ('Croque-monsieur & taboulé', ARRAY['rapide']),
  ('Galette Jambon Œuf', ARRAY['rapide']),
  ('Ha kao & riz', ARRAY['rapide']),
  ('Nouilles à la viande hachée', ARRAY['rapide']),
  ('Oeufs au plat', ARRAY['rapide', 'végétarien']),
  ('Patate douce rotie, haricots, poisson', ARRAY['four', 'poisson']),
  ('Paupiette au parmesan', ARRAY['mijoté']),
  ('Petits pois carottes & jambon', ARRAY['rapide']),
  ('Pizza', ARRAY['rapide', 'four']),
  ('Poke bowl au thon', ARRAY['rapide', 'froid']),
  ('Pommes de terre sautées & jambon', ARRAY['rapide']),
  ('Porc à la crème & pâtes', ARRAY['rapide', 'pâtes']),
  ('Porc à la crème, champignons et riz', ARRAY['rapide']),
  ('Poulet & pommes de terre', ARRAY['four']),
  ('Quesadillas au poulet et fromage', ARRAY['rapide']),
  ('Quiche au thon', ARRAY['four']),
  ('Quiche lorraine & riz', ARRAY['four']),
  ('Ratatouille riz', ARRAY['mijoté', 'végétarien']),
  ('Semoule saucisse', ARRAY['rapide']),
  ('Soupe', ARRAY['hiver']),
  ('Tarte chèvre, miel & oignons, salade', ARRAY['four', 'végétarien']),
  ('Tomates farcies et riz', ARRAY['four'])
) AS v(name, tags)
WHERE m.name = v.name AND m.user_id IS NULL AND cardinality(m.tags) = 0;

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

  SELECT string_agg(f.meal || ' / ' || f.ingredient, ', ') INTO missing
  FROM qty_fix f
  WHERE NOT EXISTS (
    SELECT 1 FROM meal_ingredients mi
    JOIN meals m ON m.id = mi.meal_id JOIN ingredients i ON i.id = mi.ingredient_id
    WHERE m.name = f.meal AND m.user_id IS NULL AND i.name = f.ingredient AND mi.quantity = f.quantity
  );
  IF missing IS NOT NULL THEN RAISE EXCEPTION 'Quantités non corrigées : %', missing; END IF;
END $$;

COMMIT;
