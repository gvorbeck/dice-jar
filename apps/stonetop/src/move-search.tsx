import { useState } from 'react';
import { EmptyState, Field, Hint } from '@dice-jar/browser';
import { Row } from '@dice-jar/app';
import { ALL_PLAYBOOK_MOVES } from '@/rules/moves/allPlaybookMoves';
import { MOVE_GROUPS } from '@/rules/moves/groups';
import { GHOST_MOVES, REVENANT_MOVES, THRALL_MARK_DEFINITIONS, THRALL_MOVES } from '@/rules/moves/inserts';
import { LIGHTBEARER_INVOCATIONS } from '@/rules/moves/lightbearerInvocations';
import { Rules } from './custom/Rules';

const ALL = [
  ...MOVE_GROUPS.flatMap((g) => g.moves),
  ...Object.values(ALL_PLAYBOOK_MOVES).flat(),
  ...LIGHTBEARER_INVOCATIONS,
  ...REVENANT_MOVES,
  ...GHOST_MOVES,
  ...THRALL_MOVES,
  ...THRALL_MARK_DEFINITIONS,
].sort((a, b) => a.name.localeCompare(b.name));

/** Every move of the game, by name, to read. */
export default function MoveSearch() {
  const [text, setText] = useState('');
  const find = text.trim().toLowerCase();
  const found = find ? ALL.filter((m) => m.name.toLowerCase().includes(find)) : [];
  return (
    <>
      <Field aria-label="Search moves by name" type="search" placeholder="Search moves by name…" value={text} onChange={setText} />
      <Hint>{find && `${found.length} ${found.length === 1 ? 'move' : 'moves'} found.`}</Hint>
      {find && !found.length && <EmptyState>{`No moves match "${text.trim()}".`}</EmptyState>}
      <Row className="found">
        {found.map((move, i) => (
          <Rules key={`${move.id}-${i}`} move={move} />
        ))}
      </Row>
    </>
  );
}
