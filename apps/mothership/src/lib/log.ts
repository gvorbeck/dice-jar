// How a roll log line is colored. The crew page reads lines back from Firestore, so the tone comes from the text alone.

const RESULT = /(SUCCESS|YOU HOLD IT TOGETHER|FAILURE|FAILED|PANIC\.)/;
const HARM =
  /HEALTH AT ZERO|WOUND TAKEN|DEATH SAVE|OVERDOSE ROLL \d+ UNDER|STRESS SET TO (1[5-9]|20)\.|WHAT\?|WHICH\?|NEEDS|UNKNOWN COMMAND/;

export type Tone = 'live' | 'alert';

// Another character's line starts "NAME · ", and a name is never a result word.
const detailAt = (line: string) => {
  const sep = line.lastIndexOf(' · ');
  return sep < 0 ? 0 : sep + 3;
};

/** The line cut around its first result word after any name, marked live (a good result) or alert (a bad one). Later text, like a Panic table row, can name other result words. */
export const logParts = (line: string): { text: string; tone?: Tone }[] => {
  const from = detailAt(line);
  const m = RESULT.exec(line.slice(from));
  if (!m) return [{ text: line }];
  const [word] = m;
  const at = from + m.index;
  const parts: { text: string; tone?: Tone }[] = [
    { text: line.slice(0, at) },
    { text: word, tone: /^(SUCCESS|YOU)/.test(word) ? 'live' : 'alert' },
    { text: line.slice(at + word.length) },
  ];
  return parts.filter((p) => p.text);
};

/** A line with no result word that reports a Wound, an overdose, high Stress or an error shows all in alert. */
export const isBad = (line: string) => !RESULT.test(line.slice(detailAt(line))) && HARM.test(line);
