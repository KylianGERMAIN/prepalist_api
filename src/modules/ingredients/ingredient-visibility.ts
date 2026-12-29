import { FindOptionsWhere, IsNull } from 'typeorm';
import { Ingredient } from './entities/ingredient.entity';

/** Ingrédients utilisables par un compte : le catalogue commun et les siens. `null` = catalogue seul. */
export const usableBy = (
  userId: string | null,
  criteria: FindOptionsWhere<Ingredient> = {},
): FindOptionsWhere<Ingredient>[] => [
  { ...criteria, userId: IsNull() },
  ...(userId ? [{ ...criteria, userId }] : []),
];
