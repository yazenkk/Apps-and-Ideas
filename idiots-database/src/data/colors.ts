import type { Color } from './words';

/** Original descriptions, written for this site. Nothing here is quoted from the book. */
export const COLOR_INFO: Record<Color, { name: string; tagline: string; blurb: string }> = {
  red: {
    name: 'Red',
    tagline: 'Wants it done by lunch',
    blurb: 'Moves fast, says it straight and would rather fix a wrong decision than wait for a right one.',
  },
  yellow: {
    name: 'Yellow',
    tagline: 'Already telling the story',
    blurb: 'Brings the energy, the ideas and the anecdotes. The follow-up email may take a while.',
  },
  green: {
    name: 'Green',
    tagline: 'Remembered your birthday',
    blurb: 'Steady, kind and easy to be around. Will say "I don\'t mind" when they do, in fact, mind.',
  },
  blue: {
    name: 'Blue',
    tagline: 'Read the manual twice',
    blurb: 'Careful, precise and usually right. Has a few questions before you go any further.',
  },
};

export const PAIR_INFO: Record<string, string> = {
  'red+yellow': 'Big ideas, launched immediately. Great at starting things, and at volume.',
  'green+red': 'Pushes hard, then checks you got home safely. An unusual mix.',
  'blue+red': 'High standards with a deadline attached. Has already spotted the mistake.',
  'green+yellow': 'Warm, easy company. Everyone is invited and everyone feels looked after.',
  'blue+yellow': 'A party with a spreadsheet behind it. Spontaneous, according to the plan.',
  'blue+green': 'Calm, careful and dependable. Says little, notices everything.',
};

export function describe(dominant: Color[]): string {
  if (dominant.length === 1) return COLOR_INFO[dominant[0]].blurb;
  if (dominant.length === 2) return PAIR_INFO[[...dominant].sort().join('+')];
  return 'Hard to pin down. Which color shows up probably depends on the day and who else is in the room.';
}
