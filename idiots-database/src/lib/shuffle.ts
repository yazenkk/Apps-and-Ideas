import { WORDS, type Word } from '../data/words';

export const WORDS_PER_SCREEN = 11;

/** Small seeded random generator (mulberry32), so a word order can be reproduced from its seed. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** All words in the random order for this seed (Fisher-Yates). */
export function shuffledWords(seed: number): Word[] {
  const next = random(seed);
  const words = [...WORDS];
  for (let i = words.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [words[i], words[j]] = [words[j], words[i]];
  }
  return words;
}

export function screensFor(seed: number): Word[][] {
  const words = shuffledWords(seed);
  const screens: Word[][] = [];
  for (let i = 0; i < words.length; i += WORDS_PER_SCREEN) screens.push(words.slice(i, i + WORDS_PER_SCREEN));
  return screens;
}
