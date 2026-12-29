import { FindOptionsWhere } from 'typeorm';
import { Meal, MealStatus } from './entities/meal.entity';

/**
 * Repas qu'un compte peut voir : le catalogue publié et les siens.
 * Toute lecture de repas passe par ici, sinon la recette privée d'un autre fuite ;
 * seule la modération lit, sans lui, les recettes en attente.
 */
export const visibleTo = (
  userId: string,
  criteria: FindOptionsWhere<Meal> = {},
): FindOptionsWhere<Meal>[] => [
  { ...criteria, status: MealStatus.PUBLISHED },
  { ...criteria, userId },
];
