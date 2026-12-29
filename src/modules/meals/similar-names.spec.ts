import { similarNames } from './similar-names';

const names = (name: string, others: string[]) =>
  similarNames(
    name,
    others.map((n) => ({ name: n })),
  ).map((o) => o.name);

describe('similarNames', () => {
  it('ignore accents, pluriels, casse et petits mots', () => {
    expect(
      names('Curry de pois chiches', ['CURRY POIS CHICHE', 'Pâtes à la feta']),
    ).toEqual(['CURRY POIS CHICHE']);
    expect(names('Oeufs cocotte', ['Œuf cocotte'])).toHaveLength(1);
    expect(names('Pates carbonara', ['Pâtes à la carbonara'])).toHaveLength(1);
  });

  it('ne rapproche pas deux plats pour un seul mot commun', () => {
    expect(names('Pâtes carbonara', ['Pâtes feta'])).toEqual([]);
  });

  it('met le plus proche en tête', () => {
    expect(names('Carbonara', ['Pâtes carbonara', 'Carbonara'])).toEqual([
      'Carbonara',
      'Pâtes carbonara',
    ]);
  });

  it('supporte un nom sans mot utile', () => {
    expect(names('Ha', ['Ha', 'Kao'])).toEqual([]);
  });
});
