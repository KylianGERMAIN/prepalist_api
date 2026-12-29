import { Candidate, pickMeal, PickContext } from './meal-picker';

const meal = (id: string, extra: Partial<Candidate> = {}): Candidate => ({
  id,
  tags: [],
  rating: null,
  ingredientCount: 3,
  ...extra,
});

const WEEKDAY_IN_JULY: PickContext = {
  placed: new Map(),
  month: 7,
  weekend: false,
};

/** Tous les repas atteignables, en balayant l'intervalle de tirage. */
const reachable = (meals: Candidate[], ctx: Partial<PickContext> = {}) => {
  const ids = new Set<string>();
  for (let r = 0; r < 1; r += 0.001) {
    ids.add(pickMeal(meals, { ...WEEKDAY_IN_JULY, ...ctx }, () => r));
  }
  return [...ids].sort();
};

const share = (meals: Candidate[], id: string, ctx = {}) => {
  let hits = 0;
  for (let i = 0; i < 1000; i++) {
    const picked = pickMeal(
      meals,
      { ...WEEKDAY_IN_JULY, ...ctx },
      () => i / 1000,
    );
    if (picked === id) hits++;
  }
  return hits / 1000;
};

describe('pickMeal', () => {
  it('favorise nettement un 5/5 : quatre fois un plat non noté', () => {
    const meals = [meal('top', { rating: 5 }), meal('unrated')];
    expect(share(meals, 'top')).toBeCloseTo(0.8, 2);
  });

  it('ne tire jamais un 1/5', () => {
    expect(reachable([meal('bad', { rating: 1 }), meal('ok')])).toEqual(['ok']);
  });

  it('ne tire pas une recette sans ingrédients', () => {
    expect(
      reachable([meal('vide', { ingredientCount: 0 }), meal('ok')]),
    ).toEqual(['ok']);
  });

  it.each([
    [7, ['neutre', 'soleil']],
    [12, ['neutre', 'raclette']],
    [4, ['neutre']],
  ])('respecte la saison au mois %i', (month, expected) => {
    const meals = [
      meal('raclette', { tags: ['hiver'] }),
      meal('soleil', { tags: ['été'] }),
      meal('neutre'),
    ];
    expect(reachable(meals, { month })).toEqual(expected);
  });

  it('réserve les plats élaborés au week-end', () => {
    const meals = [meal('wellington', { tags: ['élaboré'] }), meal('ok')];
    expect(reachable(meals)).toEqual(['ok']);
    expect(reachable(meals, { weekend: true })).toEqual(['ok', 'wellington']);
  });

  it('impose, interdit ou laisse passer les tartes', () => {
    const meals = [meal('quiche', { tags: ['tarte'] }), meal('ok')];
    expect(reachable(meals, { tarte: 'only' })).toEqual(['quiche']);
    expect(reachable(meals, { tarte: 'none' })).toEqual(['ok']);
    expect(reachable(meals)).toEqual(['ok', 'quiche']);
  });

  it('pénalise un repas déjà placé et écarte le repas exclu', () => {
    const meals = [meal('a'), meal('b')];
    expect(share(meals, 'a', { placed: new Map([['a', 1]]) })).toBeCloseTo(
      0.05 / 1.05,
      2,
    );
    expect(reachable(meals, { excludedId: 'a' })).toEqual(['b']);
  });

  it('abandonne une règle plutôt que de laisser un créneau vide', () => {
    const only = meal('seul', {
      rating: 1,
      ingredientCount: 0,
      tags: ['hiver', 'élaboré'],
    });
    expect(reachable([only], { tarte: 'only', excludedId: 'seul' })).toEqual([
      'seul',
    ]);
  });

  it('garde la règle prioritaire quand deux règles se contredisent', () => {
    // En juillet, la seule tarte est d'hiver : la saison l'emporte.
    const meals = [
      meal('tartiflette', { tags: ['tarte', 'hiver'] }),
      meal('ok'),
    ];
    expect(reachable(meals, { tarte: 'only' })).toEqual(['ok']);
  });

  it('rend le dernier repas quand le tirage atteint la borne haute', () => {
    expect(pickMeal([meal('a'), meal('b')], WEEKDAY_IN_JULY, () => 1)).toBe(
      'b',
    );
  });
});
