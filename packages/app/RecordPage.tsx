import { Fragment, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorNote, saveText, useDeleteIfLeftBlank, useSheetEdits } from '@dice-jar/browser';
import { sheetStore } from '@dice-jar/firebase';
import { Action } from './controls';
import { Frame } from './Frame';
import { RollDetail } from './RollDetail';
import { Sections } from './Sections';
import type { OpenProps, OpenView, RecordView, Result, Store } from './types';
import { useSectionProps } from './useSectionProps';

/** One open record: the creator until it is done, then the sheet. Its own state is what the player sees; each change is saved after it. */
function RecordPage<R, S>({
  view,
  title,
  path,
  init,
  save,
  watch,
  deleteIfBlank,
  log,
  back,
  canPrint,
}: OpenProps<R> & { view: RecordView<R, S>; title: (record: R) => string }) {
  const { create } = view;
  const { value: record, up: edit, saved, failed, track } = useSheetEdits(init, save, 'record', watch);
  const name = title(record);
  const [last, setLast] = useState<Result<R> & { n: number }>();
  /** Shows a line. `n` makes new text each time, so that a screen reader also reads the same result twice. */
  const show = (result: Result<R>) => {
    setLast((old) => ({ ...result, n: (old?.n ?? 0) + 1 }));
    const { label, detail, total } = result;
    // A roll is never sent again, so its warning stays until a later roll is logged.
    if (total !== undefined) void track('roll', log({ characterName: name, label, detail, total }));
  };
  const [creating, setCreating] = useState(!!create && !create.isDone(init)); // read once: a change from a bot never moves the player
  const navigate = useNavigate();
  useDeleteIfLeftBlank(record, view.isBlank, () => deleteIfBlank(view.isBlank));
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
  const state = saveText(saved);
  const status = (
    <>
      {back}
      {state && <span className="header__saved"> · {state}</span>}
    </>
  );
  return (
    <Frame page="record" record={path} title={name} status={status}>
      <h1 className="page__title">{name}</h1>
      <ErrorNote>{failed}</ErrorNote>
      <output className="result" data-tone={last?.tone}>
        {last && (
          <Fragment key={last.n}>
            {last.total !== undefined && <b className="result__total">{last.total}</b>}{' '}
            <span className="result__text">
              <b className="result__label">{last.label}</b>: <RollDetail text={last.detail} />
            </span>
          </Fragment>
        )}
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
          {/* shortcut: only the button is a premium feature; the browser's own Print menu still prints the sheet (issue #135). */}
          {canPrint && (
            <Action className="btn--print" onPress={() => window.print()}>
              Print / PDF
            </Action>
          )}
          <Sections key="sheet" label="Sections" sections={view.sheet} props={props} />
        </div>
      )}
    </Frame>
  );
}

/** A view with its types closed inside, for the shared pages. */
export const openView = <R, S>(view: RecordView<R, S>, title: (record: R) => string, field = ''): OpenView => ({
  starts: (cards) => view.starts?.(cards as readonly S[]) ?? [],
  empty: view.empty,
  read: (stored) => view.schema.parse(stored),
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
  Page: (props) => (
    <RecordPage
      view={view}
      title={title}
      path={props.path}
      init={props.init as R} // the store read it with the schema of this view
      save={props.save}
      watch={props.watch as OpenProps<R>['watch']}
      deleteIfBlank={(isBlank) => props.deleteIfBlank(isBlank as (record: unknown) => boolean)}
      log={props.log}
      back={props.back}
      canPrint={props.canPrint}
    />
  ),
});
