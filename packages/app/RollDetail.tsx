/** The text of a roll. A theme can color its result words. */
export const RollDetail = ({ text }: { text: string }) => (
  <>
    {text.split(/\b(success|failure|failed)\b/i).map((part, i) =>
      i % 2 ? (
        <span key={i} className="log__word" data-tone={/^s/i.test(part) ? 'success' : 'failure'}>
          {part}
        </span>
      ) : (
        part
      ),
    )}
  </>
);
