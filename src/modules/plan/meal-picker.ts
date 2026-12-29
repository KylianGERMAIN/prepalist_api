import { MealView } from '../meals/meal-state.service';

export const TARTE_TAG = 'tarte';
const ELABORATE_TAG = 'élaboré';
const REPEAT_PENALTY = 0.05;

/** Poids de tirage par note ; un plat non noté pèse comme un 3/5. */
const RATING_WEIGHT: Record<number, number> = {
  1: 0.1,
  2: 0.4,
  3: 1,
  4: 2,
  5: 4,
};

/** Mois (1-12) où un plat saisonnier peut sortir. */
const SEASONS: Record<string, readonly number[]> = {
  hiver: [10, 11, 12, 1, 2, 3],
  été: [5, 6, 7, 8, 9],
};

export type Candidate = Pick<
  MealView,
  'id' | 'tags' | 'rating' | 'ingredientCount'
>;

export interface PickContext {
  /** Nombre de créneaux qui portent déjà chaque repas. */
  placed: ReadonlyMap<string, number>;
  month: number;
  weekend: boolean;
  /** `undefined` : une tarte peut sortir, sans être imposée. */
  tarte?: 'only' | 'none';
  /** Repas à ne pas reproposer. */
  excludedId?: string | null;
}

export const isTarte = (meal: Pick<Candidate, 'tags'>): boolean =>
  meal.tags.includes(TARTE_TAG);

const inSeason = (tags: string[], month: number): boolean =>
  tags.every((tag) => SEASONS[tag]?.includes(month) ?? true);

/**
 * Chaque règle est abandonnée si elle ne laisse aucun repas : un petit catalogue
 * remplit quand même le plan. Leur ordre est donc leur priorité.
 */
export function pickMeal(
  meals: Candidate[],
  ctx: PickContext,
  random: () => number = Math.random,
): string {
  const rules: ((meal: Candidate) => boolean)[] = [
    (meal) => meal.id !== ctx.excludedId,
    (meal) => meal.rating !== 1,
    (meal) => meal.ingredientCount !== 0,
    (meal) => inSeason(meal.tags, ctx.month),
    (meal) => !ctx.tarte || isTarte(meal) === (ctx.tarte === 'only'),
    (meal) => ctx.weekend || !meal.tags.includes(ELABORATE_TAG),
  ];
  const pool = rules.reduce((kept, rule) => {
    const next = kept.filter(rule);
    return next.length > 0 ? next : kept;
  }, meals);

  const weights = pool.map(
    (meal) =>
      RATING_WEIGHT[meal.rating ?? 3] *
      Math.pow(REPEAT_PENALTY, ctx.placed.get(meal.id) ?? 0),
  );
  let r = random() * weights.reduce((sum, w) => sum + w, 0);
  const index = weights.findIndex((w) => (r -= w) < 0);
  // Les arrondis flottants peuvent laisser r à 0 après le dernier poids.
  return pool[index === -1 ? pool.length - 1 : index].id;
}
