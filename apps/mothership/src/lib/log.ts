// How a roll log line is colored. The crew page reads lines back from Firestore, so the tone comes from the text alone.

const RESULT = /(SUCCESS|YOU HOLD IT TOGETHER|FAILURE|FAILED|PANIC\.)/;
const HARM =
  /HEALTH AT ZERO|WOUND TAKEN|DEATH SAVE|OVERDOSE ROLL \d+ UNDER|STRESS SET TO (1[5-9]|20)\.|WHAT\?|WHICH\?|NEEDS|UNKNOWN COMMAND|TAKES ONLY|END WITH \+ OR -|ADVANTAGE IS FOR/;

export type Tone = 'live' | 'alert';

/** The line cut around its first result word, marked live (a good result) or alert (a bad one). Later text, like a Panic table row, can name other result words. */
export const logParts = (line: string): { text: string; tone?: Tone }[] => {
  const m = RESULT.exec(line);
  if (!m) return [{ text: line }];
  const [word] = m;
  const at = m.index;
  const parts: { text: string; tone?: Tone }[] = [
    { text: line.slice(0, at) },
    { text: word, tone: /^(SUCCESS|YOU)/.test(word) ? 'live' : 'alert' },
    { text: line.slice(at + word.length) },
  ];
  return parts.filter((p) => p.text);
};

/** A line with no result word that reports a Wound, an overdose, high Stress or an error shows all in alert. */
export const isBad = (line: string) => !RESULT.test(line) && HARM.test(line);
