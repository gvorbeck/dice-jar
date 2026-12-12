// How a roll log line is colored. The crew page reads lines back from Firestore, so the tone comes from the text alone.

const RESULT = /(SUCCESS|YOU HOLD IT TOGETHER|FAILURE|FAILED|PANIC\.)/;
const HARM =
  /HEALTH AT ZERO|WOUND TAKEN|DEATH SAVE|OVERDOSE ROLL \d+ UNDER|STRESS SET TO (1[5-9]|20)\.|WHAT\?|WHICH\?|NEEDS|UNKNOWN COMMAND/;

export type Tone = 'live' | 'alert';

/** The line cut around its result words, each marked live (a good result) or alert (a bad one). */
export const logParts = (line: string): { text: string; tone?: Tone }[] =>
  line
    .split(RESULT)
    .filter(Boolean)
    .map((text) => (RESULT.test(text) ? { text, tone: /^(SUCCESS|YOU)/.test(text) ? 'live' : 'alert' } : { text }));

/** A line with no result word that reports a Wound, an overdose, high Stress or an error shows all in alert. */
export const isBad = (line: string) => !RESULT.test(line) && HARM.test(line);
