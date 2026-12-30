import { SCREEN } from '@/rules/data/screen';
import { Box } from './Box';

/** 'Term: effect' marks the term. A row without a colon stays plain. */
function rule(text: string) {
  const at = text.indexOf(': ');
  if (at < 0) return text;
  return (
    <>
      <span className="box__term">{text.slice(0, at)}</span> {text.slice(at + 2)}
    </>
  );
}

/** Quick rules for the Handler, from the Agent's Handbook. Closed at first, because it is long. */
export default function GmScreen() {
  return (
    <details>
      <summary>Show the quick rules</summary>
      <div className="boxes">
        {SCREEN.map((b) => (
          <Box key={b.title} title={b.title} page={b.page} rows={b.rows.map(([left, right]) => ({ key: left, left: rule(left), right }))} />
        ))}
      </div>
    </details>
  );
}
