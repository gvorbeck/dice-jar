import { Win } from './ui/Win';
import { Panel } from './ui/Panel';
import { SCREEN as BOXES } from './rules/data/screen';

/** 'Term: effect' shows the term as a heading; rows without a colon stay plain. */
function rule(text: string) {
  const at = text.indexOf(': ');
  return at < 0 ? (
    text
  ) : (
    <>
      <span className="panel-rows__term">{text.slice(0, at)}</span> {text.slice(at + 2)}
    </>
  );
}

// Built once: the game page re-renders on every roll, and the same element lets React skip this whole subtree.
const SCREEN = (
  <Win title="GM SCREEN" className="win--bare" collapsible>
    <div className="masonry">
      {BOXES.map((b) => (
        <Panel
          key={b.title}
          sub
          title={b.title}
          page={b.page}
          rows={b.rows.map(([left, right]) => ({ key: left, left: rule(left), right }))}
        />
      ))}
    </div>
  </Win>
);

/** Game page section, collapsed until its title is clicked: quick rules for the Handler, from the Agent's Handbook. */
export default function GmScreen() {
  return SCREEN;
}
