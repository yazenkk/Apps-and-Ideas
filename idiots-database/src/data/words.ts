/**
 * The word list from the color table in Thomas Erikson's "Surrounded by Idiots".
 *
 * A word's ID is its position in WORDS, and responses are stored by ID.
 * Never reorder or delete words. Only add to the end.
 *
 * The book prints "Reflecting" twice under Blue. It appears once here, which is
 * why Blue has 21 words and the others have 22. Scoring adjusts for that.
 */
export const COLORS = ['red', 'yellow', 'green', 'blue'] as const;
export type Color = (typeof COLORS)[number];

const TABLE: Record<Color, string[]> = {
  red: [
    'Aggressive', 'Ambitious', 'Strong-willed', 'Goal-oriented', 'Pushing', 'Problem-solver',
    'Pioneer', 'Decisive', 'Innovator', 'Impatient', 'Controlling', 'Convincing',
    'Performance-oriented', 'Powerful', 'Results-oriented', 'Initiator', 'Speed', 'Timekeeper',
    'Intense', 'Opinionated', 'Straightforward', 'Independent',
  ],
  yellow: [
    'Talkative', 'Enthusiastic', 'Persuasive', 'Creative', 'Optimistic', 'Social',
    'Spontaneous', 'Expressive', 'Charming', 'Full of vitality', 'Self-centered', 'Sensitive',
    'Adaptable', 'Inspiring', 'Needs attention', 'Encouraging', 'Communicative', 'Flexible',
    'Open', 'Sociable', 'Imaginative', 'Easygoing',
  ],
  green: [
    'Patient', 'Relaxed', 'Self-controlled', 'Reliable', 'Composed', 'Loyal',
    'Modest', 'Understanding', 'Lengthy', 'Stable', 'Prudent', 'Discreet',
    'Supportive', 'Good listener', 'Helpful', 'Producer', 'Persistent', 'Reluctant',
    'Thoughtful', 'Conceals feelings', 'Considerate', 'Kind',
  ],
  blue: [
    'Conscientious', 'Systematic', 'Distant', 'Correct', 'Conventional', 'Seems insecure',
    'Objective', 'Structured', 'Analytical', 'Perfectionist', 'Needs time', 'Reflecting',
    'Methodical', 'Seeks facts', 'Quality-oriented', 'Scrutinizes', 'Follows rules', 'Logical',
    'Questioning', 'Meticulous', 'Reserved',
  ],
};

export interface Word {
  id: number;
  text: string;
  color: Color;
}

export const WORDS: Word[] = COLORS.flatMap((color) =>
  TABLE[color].map((text) => ({ text, color })),
).map((word, id) => ({ id, ...word }));

export const WORDS_PER_COLOR: Record<Color, number> = {
  red: TABLE.red.length,
  yellow: TABLE.yellow.length,
  green: TABLE.green.length,
  blue: TABLE.blue.length,
};

export const MIN_WORDS = 4;
