const partOf = (part: string) => (part[0] === '(' ? 'log__band' : /^-?\d/.test(part) ? 'log__sum' : 'log__word');
const toneOf = (word: string) => (/^s/i.test(word) ? 'success' : /^f/i.test(word) ? 'failure' : undefined);
/** The text of a roll. A theme can color its result words, the total and the band in it. */
export const RollDetail = ({ text }: { text: string }) => (
  <>
    {text.split(/((?<== )-?\d+\b|(?<=\d )\([^()]*\)$|\b(?:success|failure|failed)\b)/i).map((part, i) =>
      i % 2 ? (
        <span key={i} className={partOf(part)} data-tone={toneOf(part)}>
          {part}
        </span>
      ) : (
        part
      ),
    )}
  </>
);
