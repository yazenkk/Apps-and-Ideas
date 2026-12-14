import { COLORS, MIN_WORDS, WORDS, WORDS_PER_COLOR, type Color } from '../data/words.ts';

/** Four numbers adding up to 1. */
export type Shares = Record<Color, number>;
/** Four whole numbers adding up to 100. */
export type Percents = Record<Color, number>;

const DOMINANT_SHARE = 0.25;

/**
 * One rater's shares. Each color is scored by the fraction of its own words that
 * were picked, so Blue's shorter list (21 vs. 22) doesn't count against it.
 */
export function scoreWords(wordIds: number[]): Shares {
  const picked: Shares = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const id of wordIds) picked[WORDS[id].color] += 1;

  const rates = COLORS.map((color) => picked[color] / WORDS_PER_COLOR[color]);
  const total = rates.reduce((a, b) => a + b, 0);
  if (total === 0) throw new Error('Cannot score an empty selection');

  return Object.fromEntries(COLORS.map((color, i) => [color, rates[i] / total])) as Shares;
}

/** Turns running totals into the plain average across raters: one person, one vote. */
export function averageShares(sums: Shares, raters: number): Shares {
  return Object.fromEntries(COLORS.map((color) => [color, sums[color] / raters])) as Shares;
}

/** Rounds to whole percentages that always total exactly 100 (largest remainder). */
export function toPercents(shares: Shares): Percents {
  const exact = COLORS.map((color) => ({ color, value: shares[color] * 100 }));
  const result = Object.fromEntries(exact.map(({ color, value }) => [color, Math.floor(value + 1e-9)])) as Percents;

  let missing = 100 - COLORS.reduce((sum, color) => sum + result[color], 0);
  const byRemainder = [...exact].sort((a, b) => (b.value - Math.floor(b.value + 1e-9)) - (a.value - Math.floor(a.value + 1e-9)));
  for (const { color } of byRemainder) {
    if (missing <= 0) break;
    result[color] += 1;
    missing -= 1;
  }
  return result;
}

/** Colors at 25% or more, strongest first. There is always at least one. */
export function dominantColors(shares: Shares): Color[] {
  return COLORS.filter((color) => shares[color] >= DOMINANT_SHARE - 1e-9).sort((a, b) => shares[b] - shares[a]);
}

/** Checks untrusted input: unique, real word IDs, and enough of them. */
export function isValidSelection(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length >= MIN_WORDS &&
    value.length <= WORDS.length &&
    value.every((id) => Number.isInteger(id) && id >= 0 && id < WORDS.length) &&
    new Set(value).size === value.length
  );
}
