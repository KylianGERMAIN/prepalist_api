const SIMILAR_ABOVE = 0.5;
const MAX_SIMILAR = 5;

const wordsOf = (name: string): Set<string> =>
  new Set(
    name
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      // NFD ne décompose pas la ligature.
      .replace(/œ/g, 'oe')
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2)
      .map((word) => word.replace(/s$/, '')),
  );

/** Repas au nom proche, le plus proche en tête : accents, pluriels et petits mots ignorés. */
export function similarNames<T extends { name: string }>(
  name: string,
  others: T[],
): T[] {
  const words = wordsOf(name);
  return others
    .map((other) => {
      const theirs = wordsOf(other.name);
      const shared = [...words].filter((word) => theirs.has(word)).length;
      return {
        other,
        score: (2 * shared) / Math.max(words.size + theirs.size, 1),
      };
    })
    .filter(({ score }) => score > SIMILAR_ABOVE)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SIMILAR)
    .map(({ other }) => other);
}
