import { useContext, useEffect, useState, type ComponentType } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ConfirmDialog, ErrorNote, Hint, Select, useRun, useToastOptional } from '@dice-jar/browser';
import { gameUrl } from '@dice-jar/game-id';
import { Block } from './Block';
import { Form, Row } from './controls';
import { RecordsContext, Refusal, type Stored } from './records';
import { deleteRecord, openStore } from './store';
import type { AnyRecord, CardsProps, StartProps } from './types';
import { SubList } from './SubList';
import { useFocusAfterRemoval } from './gamePage';

export const recordUrl = (gameId: string, path: string, id: string) => `${gameUrl(gameId)}/${path}/${id}`;

const failure = (e: unknown) => (e instanceof Refusal ? e.message : 'Something went wrong. Check your connection and try again.');

const Cards = ({ cards }: CardsProps) => (
  <ul className="cards">
    {cards.map(({ id, warn, card }) => (
      <li key={id} className="card" data-warn={warn || undefined}>
        {card}
      </li>
    ))}
  </ul>
);

/** Asks in the list itself, under the button. */
const PlainStart = ({ starts, busy, error, onStart, onCancel, id, action }: StartProps & { id: string; action: string }) => {
  const [pick, setPick] = useState(starts[0]!.value);
  useEffect(() => document.getElementById(id)?.focus(), [id]);
  return (
    <>
      <Row className="starts">
        <Form action={action} off={busy && 'Wait for the answer'} onSubmit={() => onStart(pick)}>
          <Select id={id} label="Start with" visible value={pick} options={starts} onChange={setPick} />
        </Form>
        <Button onPress={onCancel}>Cancel</Button>
      </Row>
      {error}
    </>
  );
};

interface ListProps {
  gameId: string;
  record: AnyRecord;
  word: string;
  /** Why the game takes no more. */
  full: string | false;
  List?: ComponentType<CardsProps> | undefined;
  StartForm?: ComponentType<StartProps> | undefined;
}
/** The records of one kind: a card for each, and the way to make one. */
export function RecordList({ gameId, record, word, full, List = Cards, StartForm }: ListProps) {
  const noun = record.noun.toLowerCase();
  const plural = record.plural.toLowerCase();
  const list = useContext(RecordsContext)[record.path] ?? {};
  const nav = useNavigate();
  const { busy, err, run } = useRun(failure);
  const [starts, setStarts] = useState<StartProps['starts']>([]);
  const [doomed, setDoomed] = useState<{ id: string; title: string } | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const toast = useToastOptional();
  const { target, removing } = useFocusAfterRemoval(list.data);

  // The server can refuse a new record after its page is open, for example a record made offline.
  const handleRejected = () => toast?.addToast(`The new ${noun} was not saved.`, 'error');
  // The view is large, so it loads on the first press. The choices and the free limit need the list, so the button waits for it.
  const create = (start?: string) =>
    run(async () => {
      const { view, store } = await openStore(record);
      const choices = start === undefined ? view.starts((list.data ?? []).map((r) => r.data)) : [];
      if (choices.length) return setStarts(choices);
      const id = await store.create(gameId, view.empty(start), handleRejected);
      setStarts([]); // the next page can take a moment, and Back in that time stays here
      void nav(recordUrl(gameId, record.path, id));
    });
  const handleNew = () => create();
  const handleCancel = () => {
    setStarts([]);
    target.current?.focus();
  };
  const asks = starts.length > 0;
  const error = <ErrorNote>{err}</ErrorNote>;
  const question = { starts, busy, error, onStart: (start: string) => void create(start), onCancel: handleCancel };
  // Not awaited: the write settles only when the server answers, so never offline. The list updates from the local cache.
  const handleDelete = () => {
    if (!doomed) return;
    removing(doomed.id);
    setDeleteFailed(false);
    deleteRecord(record, gameId, doomed.id).catch(() => setDeleteFailed(true));
  };

  const cardOf = ({ id, data }: Stored) => {
    const { title, lines, warn } = record.card(data, data);
    const card = (
      <>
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
      </>
    );
    return { id, title, warn, card };
  };

  return (
    <Block id={plural} title={record.plural}>
      <SubList sub={list} error={`Could not load ${plural}. Reload to retry.`} empty={record.add?.none ?? `No ${plural} yet.`}>
        {(items) => <List cards={items.map(cardOf)} />}
      </SubList>
      <Button ref={target} className="btn--new" onPress={handleNew} disabled={busy || !list.data || !!full}>
        {record.add?.label ?? `New ${noun}`}
      </Button>
      {asks &&
        (StartForm ? <StartForm {...question} /> : <PlainStart {...question} id={`start-${record.path}`} action={`Create ${noun}`} />)}
      {full && <Hint>{full}</Hint>}
      {!asks && error}
      <ErrorNote>{deleteFailed && `Could not delete the ${noun}. Check your connection and try again.`}</ErrorNote>
      {doomed && (
        <ConfirmDialog title={`Delete this ${noun}?`} confirm="Delete" onClose={() => setDoomed(null)} onConfirm={handleDelete}>
          Delete {doomed.title} for everyone in this {word}? This cannot be undone. Past rolls stay in the log.
        </ConfirmDialog>
      )}
    </Block>
  );
}
