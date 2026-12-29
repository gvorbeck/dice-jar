/**
 * A creation step's status inside a StepNav button (its `mark`): `!` with "has open items", or `✓` with "complete". The glyph and the
 * hidden text carry the status, so colour is only a hint. `data-warn` and `data-ok` let each app colour it with its own tokens.
 */
export const StepMark = ({ open }: { open: boolean }) => (
  <span className="steps__flag" {...(open ? { 'data-warn': true } : { 'data-ok': true })}>
    <span aria-hidden="true">{open ? '!' : '✓'}</span>
    <span className="sr-only">{open ? ' has open items' : ' complete'}</span>
  </span>
);
