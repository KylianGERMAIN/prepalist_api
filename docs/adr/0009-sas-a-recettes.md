# 0009 — Sas à recettes

- **Statut** : acceptée, 2026-12-29.
- **Source** : issues #95, #96, #97, #98 et #106.

## Contexte

Seul l'admin créait des recettes, toutes visibles de tous. L'application doit accepter
celles de chaque compte sans que le catalogue commun se remplisse de doublons ou de
recettes inachevées.

## Décision

- Un compte ne voit que le catalogue et ses recettes : `visibleTo`
  (`src/modules/meals/meal-visibility.ts`) est la seule règle de lecture.
- Une recette acceptée perd son propriétaire : `user_id` NULL équivaut à `PUBLISHED`,
  garanti par `CHK_meals_published_is_catalog`. L'auteur reste dans `submitted_by`,
  que l'API n'expose pas.
- Un ingrédient inconnu est personnel jusqu'à ce que l'admin l'accepte ou le remplace.

## Conséquences

- L'auteur ne modifie plus une recette acceptée ; il peut la copier.
- Supprimer un compte n'efface aucune recette publiée.
- Une lecture de `meals` qui n'utilise pas `visibleTo` expose les recettes privées.
- Revenir à une version antérieure (v0.7.0) rendrait publiques les recettes privées, que
  son code ne filtre pas : un incident se corrige vers l'avant.
- Accepter un ingrédient ne fusionne pas les homonymes des autres comptes : ils gardent
  le leur jusqu'à ce qu'une de leurs recettes soit proposée.
- Dépublier une recette du catalogue demandera un statut de plus.

## Option écartée

Garder l'auteur propriétaire de sa recette publiée : il pourrait la changer après
validation, et la suppression de son compte viderait les plannings des autres.
