import { describe, expect, it } from 'vitest';
import { COLORS, WORDS, WORDS_PER_COLOR, type Color } from '../../src/data/words';
import { describe as describeColors, PAIR_INFO } from '../../src/data/colors';
import { averageShares, dominantColors, isValidSelection, scoreWords, toPercents, type Shares } from '../../src/lib/scoring';
import { screensFor, shuffledWords } from '../../src/lib/shuffle';

const pick = (color: Color, count: number) => WORDS.filter((w) => w.color === color).slice(0, count).map((w) => w.id);
const total = (p: Record<Color, number>) => COLORS.reduce((sum, c) => sum + p[c], 0);

describe('word list', () => {
  it('has 87 unique words split 22/22/22/21', () => {
    expect(new Set(WORDS.map((w) => w.text.toLowerCase())).size).toBe(87);
    expect(WORDS_PER_COLOR).toEqual({ red: 22, yellow: 22, green: 22, blue: 21 });
    expect(WORDS.every((w, i) => w.id === i)).toBe(true);
  });
});

describe('scoring', () => {
  it('gives 54% / 46% for 13 Red and 11 Green words', () => {
    expect(toPercents(scoreWords([...pick('red', 13), ...pick('green', 11)]))).toEqual({ red: 54, yellow: 0, green: 46, blue: 0 });
  });

  it('gives an even split when every word is picked', () => {
    const shares = scoreWords(WORDS.map((w) => w.id));
    for (const color of COLORS) expect(shares[color]).toBeCloseTo(0.25, 10);
    expect(dominantColors(shares)).toHaveLength(4);
  });

  it('always rounds to a total of 100', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const ids = shuffledWords(seed).slice(0, 4 + (seed % 84)).map((w) => w.id);
      const shares = scoreWords(ids);
      const percents = toPercents(shares);
      expect(total(percents)).toBe(100);
      for (const c of COLORS) expect(Math.abs(percents[c] - shares[c] * 100)).toBeLessThan(1);
      expect(dominantColors(shares).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('counts each rater equally, however many words they pick', () => {
    const heavy = scoreWords(pick('red', 22));
    const light = scoreWords(pick('green', 4));
    const sums = Object.fromEntries(COLORS.map((c) => [c, heavy[c] + light[c]])) as Shares;
    expect(toPercents(averageShares(sums, 2))).toEqual({ red: 50, yellow: 0, green: 50, blue: 0 });
  });

  it('rejects bad selections', () => {
    for (const bad of [null, 'x', [], [1, 2, 3], [1, 1, 2, 3], [0, 1, 2, 87], [-1, 1, 2, 3], [0.5, 1, 2, 3], ['1', 2, 3, 4]]) {
      expect(isValidSelection(bad)).toBe(false);
    }
    expect(isValidSelection([0, 1, 2, 86])).toBe(true);
  });

  it('has a description for every color pair', () => {
    expect(Object.keys(PAIR_INFO)).toHaveLength(6);
    for (const a of COLORS) for (const b of COLORS) if (a !== b) expect(describeColors([a, b])).toBeTruthy();
  });
});

describe('shuffle', () => {
  it('shows every word once, across 8 screens, in a repeatable order', () => {
    const screens = screensFor(42);
    expect(screens.map((s) => s.length)).toEqual([11, 11, 11, 11, 11, 11, 11, 10]);
    expect(new Set(screens.flat().map((w) => w.id)).size).toBe(87);
    expect(screensFor(42)).toEqual(screens);
    expect(screensFor(43)).not.toEqual(screens);
  });

  it('puts every word first about equally often', () => {
    const counts = new Array(87).fill(0);
    for (let seed = 0; seed < 87 * 200; seed++) counts[shuffledWords(seed)[0].id] += 1;
    expect(Math.min(...counts)).toBeGreaterThan(130);
    expect(Math.max(...counts)).toBeLessThan(270);
  });
});
