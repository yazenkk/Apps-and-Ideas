import type { Color } from './words';

/** Original text for the color pages. Keep it that way: no passages from the book. */
export const GUIDES: Record<Color, { title: string; description: string; intro: string; spot: string[]; talk: string[]; friction: string }> = {
  red: {
    title: 'Red Personality: Traits, Words and How to Deal With One',
    description: 'What a Red personality (or colour) looks like in real life, the 22 words linked to it, and how to get along with the Red in your group.',
    intro: 'Reds are in a hurry, and you are standing in the doorway. They like goals, short answers and being the one who decides. What sounds like an argument to you is often, to them, just a Tuesday.',
    spot: [
      'Orders for the table, and is usually right about it.',
      'Replies to your long message with “ok” or “no”.',
      'Turns a board game into a tournament.',
      'Says the awkward thing everyone else was thinking.',
    ],
    talk: [
      'Start with the point. The background can come later, if they ask.',
      'Disagree openly. They tend to respect it more than silence.',
      'Offer options, not a list of problems.',
      'Don\'t take the tone personally. It is usually about the task.',
    ],
    friction: 'Reds most often clash with Greens, who need time to warm to a change and may not say that they are unhappy about it. The Red thinks it was agreed. The Green thinks nobody asked.',
  },
  yellow: {
    title: 'Yellow Personality: Traits, Words and How to Deal With One',
    description: 'What a Yellow personality (or colour) looks like in real life, the 22 words linked to it, and how to get along with the Yellow in your group.',
    intro: 'Yellows walk into a room and the volume goes up. They think out loud, make friends in queues and believe it will all work out. It often does, sometimes because a Blue quietly checked the booking.',
    spot: [
      'Has a story for this. And another one it reminded them of.',
      'Starts the group chat, names it and adds forty people.',
      'Says yes first and looks at the calendar second.',
      'Knows the waiter\'s name by dessert.',
    ],
    talk: [
      'Leave room for small talk. For them it is not a detour.',
      'Show some enthusiasm before you bring up the problems.',
      'Agree on who does what, and write it down.',
      'If it matters, remind them the day before.',
    ],
    friction: 'Yellows most often clash with Blues. One is selling the idea while the other is asking for the source. Both leave thinking the other one wasn\'t listening.',
  },
  green: {
    title: 'Green Personality: Traits, Words and How to Deal With One',
    description: 'What a Green personality (or colour) looks like in real life, the 22 words linked to it, and how to get along with the Green in your group.',
    intro: 'Greens are the reason your group still exists. They listen, remember and turn up when they said they would. They also have an opinion about where to eat, and you will learn it three days later from someone else.',
    spot: [
      'Says “I\'m easy, whatever you all want”.',
      'Helps you move house without being asked twice.',
      'Goes quiet when voices rise.',
      'Has had the same favorite café for eleven years.',
    ],
    talk: [
      'Ask for their view directly, then wait for the answer.',
      'Give warning before a change, and explain what stays the same.',
      'Bring up difficult things in private and gently.',
      'Notice what they do. They are unlikely to point it out.',
    ],
    friction: 'Greens most often clash with Reds, whose speed can feel like pressure. A Green who feels pushed tends not to argue. They simply don\'t do it.',
  },
  blue: {
    title: 'Blue Personality: Traits, Words and How to Deal With One',
    description: 'What a Blue personality (or colour) looks like in real life, the 21 words linked to it, and how to get along with the Blue in your group.',
    intro: 'Blues want it to be right, and they can wait. They read the terms, keep the receipt and notice the typo. They may not say much, but when they begin a sentence with “actually”, take a seat.',
    spot: [
      'Compared nineteen kettles before buying one.',
      'Arrives on time and has already checked where to park.',
      'Answers “how are you?” as if it were a question.',
      'Keeps a spreadsheet for the holiday, with tabs.',
    ],
    talk: [
      'Bring facts, and say so when you are guessing.',
      'Give them time to think. Silence is not a no.',
      'Be specific: “Thursday at 3”, not “sometime soon”.',
      'Treat their questions as interest, not as an attack.',
    ],
    friction: 'Blues most often clash with Yellows, whose “roughly” and “about” can be hard to bear. A correction meant as help can land as criticism.',
  },
};
