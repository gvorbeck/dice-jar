import { useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ConfirmDialog, ErrorNote, Hint, Select, SubList, useFocusAfterRemoval, useRun } from '@dice-jar/browser';
import { gameUrl } from '@dice-jar/game-id';
import { Block } from './Block';
import { Form, Row } from './controls';
import { RecordsContext, Refusal } from './records';
import { deleteRecord, openStore } from './store';
import type { AnyRecord } from './types';

export const recordUrl = (gameId: string, path: string, id: string) => `${gameUrl(gameId)}/${path}/${id}`;

const failure = (e: unknown) => (e instanceof Refusal ? e.message : 'Something went wrong. Check your connection and try again.');

/** The records of one kind: a card for each, and the way to make one. `full` says why the game takes no more. */
export function RecordList({ gameId, record, word, full }: { gameId: string; record: AnyRecord; word: string; full: string | false }) {
  const noun = record.noun.toLowerCase();
  const plural = record.plural.toLowerCase();
  const list = useContext(RecordsContext)[record.path] ?? {};
  const nav = useNavigate();
  const { busy, err, run } = useRun(failure);
  const [starts, setStarts] = useState<{ value: string; label: string }[]>([]);
  const [pick, setPick] = useState('');
  const [doomed, setDoomed] = useState<{ id: string; title: string } | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const { target, removing } = useFocusAfterRemoval(list.data);
  const pickId = `start-${record.path}`;
  useEffect(() => {
    if (starts.length) document.getElementById(pickId)?.focus();
  }, [starts, pickId]);

  // The view is large, so it loads on the first press.
  const create = (start?: string) =>
    run(async () => {
      const { view, store } = await openStore(record);
      const choices = start === undefined ? view.starts((list.data ?? []).map((r) => r.data)) : [];
      if (choices.length) {
        setPick(choices[0]!.value);
        setStarts(choices);
      } else void nav(recordUrl(gameId, record.path, await store.create(gameId, view.empty(start))));
    });
  const handleNew = () => create();
  const handleStart = () => create(pick);
  const handleCancel = () => {
    setStarts([]);
    target.current?.focus();
  };
  // Not awaited: the write settles only when the server answers, so never offline. The list updates from the local cache.
  const handleDelete = () => {
    if (!doomed) return;
    removing(doomed.id);
    setDeleteFailed(false);
    deleteRecord(record, gameId, doomed.id).catch(() => setDeleteFailed(true));
  };

  return (
    <Block id={plural} title={record.plural}>
      <SubList sub={list} error={`Could not load ${plural}. Reload to retry.`} empty={`No ${plural} yet.`}>
        {(items) => (
          <ul className="cards">
            {items.map(({ id, data }) => {
              const { title, lines, warn } = record.card(data, data);
              return (
                <li key={id} className="card" data-warn={warn || undefined}>
                  <Link className="card__name" to={recordUrl(gameId, record.path, id)}>
                    {title}
                  </Link>
                  {lines.map((line, i) => (
                    <span key={i} className="card__line">
                      {line}
                    </span>
                  ))}
                  <Button className="card__delete" onPress={() => setDoomed({ id, title })} disabled={busy} aria-label={`Delete ${title}`}>
                    Delete
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </SubList>
      <Button ref={target} className="btn--new" onPress={handleNew} disabled={busy || !!full}>
        New {noun}
      </Button>
      {starts.length > 0 && (
        <Row className="starts">
          <Form action={`Create ${noun}`} off={busy && 'Wait for the answer'} onSubmit={handleStart}>
            <Select id={pickId} label="Start with" visible value={pick} options={starts} onChange={setPick} />
          </Form>
          <Button onPress={handleCancel}>Cancel</Button>
        </Row>
      )}
      {full && <Hint>{full}</Hint>}
      <ErrorNote>{err}</ErrorNote>
      <ErrorNote>{deleteFailed && `Could not delete the ${noun}. Check your connection and try again.`}</ErrorNote>
      {doomed && (
        <ConfirmDialog title={`Delete this ${noun}?`} confirm="Delete" onClose={() => setDoomed(null)} onConfirm={handleDelete}>
          Delete {doomed.title} for everyone in this {word}? This cannot be undone. Past rolls stay in the log.
        </ConfirmDialog>
      )}
    </Block>
  );
}
