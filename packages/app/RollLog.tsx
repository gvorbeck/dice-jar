import { useCallback, useContext } from 'react';
import { Link } from 'react-router-dom';
import { Button, ErrorNote, rollTime, SubList, useOlderPages, useRun } from '@dice-jar/browser';
import type { RollDoc } from '@dice-jar/firebase';
import { Block } from './Block';
import { recordUrl } from './RecordList';
import { RecordsContext } from './records';
import type { AnyRecord } from './types';

type Older = (gameId: string, before: number) => Promise<RollDoc[]>;

/** The text of a roll. A theme can color its result words. */
const Detail = ({ text }: { text: string }) => (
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

/** The rolls of the table, newest first. `whole`: the game may read past the newest 50. */
export function RollLog({
  gameId,
  title,
  rolls,
  older,
  whole,
  records,
}: {
  gameId: string;
  title: string;
  rolls: { data?: RollDoc[]; error?: Error };
  older: Older;
  whole: boolean;
  records: AnyRecord[];
}) {
  const lists = useContext(RecordsContext);
  const load = useCallback((before: number) => older(gameId, before), [older, gameId]);
  const history = useOlderPages(rolls.data ?? [], load);
  const { busy, err, run } = useRun('Could not load older rolls. Check your connection and try again.');
  const showOlder = () => run(history.more);
  const pathOf = (id: string) => records.find((r) => lists[r.path]?.data?.some((x) => x.id === id))?.path;
  const known = records.every((r) => lists[r.path]?.data); // before that, a missing record can still arrive
  return (
    <Block id="log" title={title}>
      <SubList
        sub={rolls}
        error="Could not load the roll log. Reload to retry."
        empty="No rolls yet. Rolls made on a sheet appear here for everyone."
      >
        {() => (
          <>
            <ol className="log" aria-label={`${title}, newest first`}>
              {history.list.map((r) => {
                const path = pathOf(r.characterId);
                const name = r.characterName.trim() || 'Unnamed';
                return (
                  <li key={r.id} className="log__line">
                    <span className="log__time">{rollTime(r.createdAt)}</span>{' '}
                    {path ? (
                      <Link className="log__who" to={recordUrl(gameId, path, r.characterId)}>
                        {name}
                      </Link>
                    ) : (
                      <span className="log__who">
                        {name}
                        {known && r.characterId && <span className="sr-only"> (deleted)</span>}
                      </span>
                    )}{' '}
                    <span className="log__label">{r.label}</span> <b className="log__total">{r.total}</b>{' '}
                    <span className="log__detail">
                      <Detail text={r.detail} />
                    </span>
                  </li>
                );
              })}
            </ol>
            {/* shortcut: only the browser holds a free game to the newest 50 rolls; the rules let anyone read the whole log (issue #135). */}
            {whole && !history.done && (
              <Button onPress={showOlder} disabled={busy}>
                Show older rolls
              </Button>
            )}
            <ErrorNote>{err}</ErrorNote>
          </>
        )}
      </SubList>
    </Block>
  );
}
