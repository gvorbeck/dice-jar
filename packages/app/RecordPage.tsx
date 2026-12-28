import { Fragment, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSheetEdits } from '@dice-jar/browser';
import { sheetStore } from '@dice-jar/firebase';
import { Action } from './controls';
import { Sections } from './Sections';
import type { OpenView, RecordView, Result, Store } from './types';
import { useSectionProps } from './useSectionProps';

/** One open record: the creator until it is done, then the sheet. */
// shortcut: no load, lock, log or delete-if-blank here; step 5c moves them in from pages/Character.tsx.
function RecordPage<R, S>({
  view,
  title,
  init,
  write,
}: {
  view: RecordView<R, S>;
  title: (record: R) => string;
  init: R;
  write: (record: R) => Promise<unknown>;
}) {
  const { create } = view;
  const { value: record, up: edit } = useSheetEdits(init, write, 'record');
  const [last, setLast] = useState<Result<R> & { n: number }>();
  /** Shows a line. `n` makes new text each time, so that a screen reader also reads the same result twice. */
  const show = (result: Result<R>) => setLast((old) => ({ ...result, n: (old?.n ?? 0) + 1 }));
  const [creating, setCreating] = useState(!!create && !create.isDone(init)); // read once: a change from a bot never moves the player
  const navigate = useNavigate();
  const props = useSectionProps(view.schema, record, edit, show);
  const open = create?.steps.map((s) => (!s.when || s.when(record)) && s.missing?.(record)).filter((m) => !!m) ?? [];
  /** Goes between the creator and the sheet. Like a new page, it starts at the top with the focus on <main>. */
  const turn = (to: boolean) => {
    setCreating(to);
    void navigate({ hash: '' });
    document.getElementById('main')?.focus();
    scrollTo(0, 0);
  };
  const handleFinish = () => {
    if (create) props.up(create.done);
    turn(false);
  };
  return (
    <>
      <h1 className="page__title">{title(record)}</h1>
      <output className="result" data-tone={last?.tone}>
        <Fragment key={last?.n}>
          {last?.total !== undefined && <b className="result__total">{last.total}</b>}{' '}
          <span className="result__text">{last ? `${last.label}: ${last.detail}` : 'Nothing rolled yet.'}</span>
        </Fragment>
      </output>
      {create && creating ? (
        <div className="create">
          <Sections key="create" creator label="Creation steps" sections={create.steps} props={props} />
          <div className="finish">
            <Action className="btn--finish" off={open.join('. ')} onPress={handleFinish}>
              {create.finish}
            </Action>
          </div>
        </div>
      ) : (
        <div className="sheet">
          {create?.edit && (
            <Action className="btn--edit" onPress={() => turn(true)}>
              {create.edit}
            </Action>
          )}
          <Sections key="sheet" label="Sections" sections={view.sheet} props={props} />
        </div>
      )}
    </>
  );
}

/** A view with its types closed inside, for the shared pages. */
export const openView = <R, S>(view: RecordView<R, S>, title: (record: R) => string, field = ''): OpenView => ({
  starts: (cards) => view.starts?.(cards as readonly S[]) ?? [],
  empty: view.empty,
  store: (at) => {
    if (view.store) return view.store(at) as Store<unknown>;
    if (!field) throw new Error('A record without `field` needs its own store');
    return sheetStore<R>({
      ...at,
      parse: (raw) => view.schema.parse(raw),
      summary: (r) => view.summary(r) as object,
      field,
    }) as Store<unknown>;
  },
  Page: ({ raw, write }) => <RecordPage view={view} title={title} init={view.schema.parse(raw)} write={write} />,
});
