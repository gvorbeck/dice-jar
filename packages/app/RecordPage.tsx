import { Fragment, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorNote } from '@dice-jar/browser';
import { sheetStore } from '@dice-jar/firebase';
import { Action } from './controls';
import { Frame } from './Frame';
import { NameTitle } from './NameTitle';
import { RollDetail } from './RollDetail';
import { Sections } from './Sections';
import type { OpenProps, OpenView, RecordView, Result, Store } from './types';
import { addStep, undoStep, type Edit, type Step } from './undo';
import { useSectionProps } from './useSectionProps';
import { saveText } from './saveText';
import { useDeleteIfLeftBlank } from './useDeleteIfLeftBlank';
import { useSheetEdits } from './useSheetEdits';

/** One open record: the creator until it is done, then the sheet. Its own state is what the player sees; each change is saved after it. */
function RecordPage<R, S>({
  view,
  noun,
  title,
  path,
  init,
  save,
  watch,
  deleteIfBlank,
  log,
  back,
  canPrint,
}: OpenProps<R> & { view: RecordView<R, S>; noun: string; title: (record: R) => string }) {
  const { create, name: own } = view;
  const [steps, setSteps] = useState<Step<R>[]>([]);
  const [undone, setUndone] = useState(0);
  // Someone else's save ends the undo, so that it never takes their change back.
  const watchAll = useCallback<typeof watch>(
    (onRemote) =>
      watch((remote, merge) => {
        setSteps([]);
        onRemote(remote, merge);
      }),
    [watch],
  );
  const { value: record, up: edit, saved, failed, track } = useSheetEdits(init, save, 'record', watchAll);
  const name = title(record);
  const [last, setLast] = useState<Result<R> & { n: number }>();
  /** Shows a line. `n` makes new text each time, so that a screen reader also reads the same result twice. */
  const show = (result: Result<R>) => {
    setLast((old) => ({ ...result, n: (old?.n ?? 0) + 1 }));
    const { label, detail, total, log: data } = result;
    // A roll is never sent again, so its warning stays until a later roll is logged.
    if (total !== undefined) void track('roll', log({ characterName: name, label, detail, total, ...(data && { data }) }));
  };
  const [creating, setCreating] = useState(!!create && !create.isDone(init)); // read once: a change from a bot never moves the player
  const navigate = useNavigate();
  useDeleteIfLeftBlank(record, view.isBlank, () => deleteIfBlank(view.isBlank));
  const handleEdit = (change: (draft: R) => void, did: Edit<R>) => {
    edit(change);
    if (!creating) setSteps((old) => addStep(old, did));
  };
  const props = useSectionProps(view.schema, record, handleEdit, show);
  // A review step can give the reason of another step: the button says it once.
  const open = [...new Set(create?.steps.map((s) => (!s.when || s.when(record)) && s.missing?.(record)).filter((m) => !!m))];
  /** Goes between the creator and the sheet. Like a new page, it starts at the top with the focus on <main>. */
  const turn = (to: boolean) => {
    setCreating(to);
    setSteps([]);
    void navigate({ hash: '' });
    document.getElementById('main')?.focus();
    scrollTo(0, 0);
  };
  const handleName = (to: string) => props.up((d) => own?.set(d, to));
  const handleFinish = () => {
    if (create) props.up(create.done);
    turn(false);
  };
  const step = steps.at(-1);
  const handleUndo = () => {
    if (!step) return;
    edit((d) => {
      const back = undoStep(step, d);
      for (const key in d) delete d[key]; // the step can have made a key
      Object.assign(d as object, back);
    });
    setSteps(steps.slice(0, -1));
    setUndone(undone + 1);
    show({ label: 'Undo', detail: `${step.label} is undone.`, tone: 'success' });
    if (steps.length === 1) document.getElementById('main')?.focus({ preventScroll: true }); // the button goes off
  };
  const heading =
    own && !creating ? (
      <NameTitle what={noun} value={own.of(record)} max={own.max} onSave={handleName}>
        {name}
      </NameTitle>
    ) : (
      <h1 className="page__title">{name}</h1>
    );
  const state = saveText(saved);
  const status = (
    <>
      {back}
      {state && <span className="header__saved"> · {state}</span>}
    </>
  );
  return (
    <Frame page="record" record={path} title={name} status={status}>
      {view.Head ? <view.Head record={record}>{heading}</view.Head> : heading}
      <ErrorNote>{failed}</ErrorNote>
      <output className="result" data-tone={last?.tone}>
        {last && (
          <Fragment key={last.n}>
            {last.total !== undefined && <b className="result__total">{last.total}</b>}{' '}
            <span className="result__text">
              <b className="result__label">{last.label}:</b> <RollDetail text={last.detail} />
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
          <Action className="btn--undo" off={!step && 'Nothing to undo'} onPress={handleUndo}>
            {step ? `Undo: ${step.label}` : 'Undo'}
          </Action>
          {/* An undo starts each section again: a question that waits was asked about the state that is gone. */}
          <Sections key={`sheet-${undone}`} label="Sections" sections={view.sheet} props={props} />
        </div>
      )}
    </Frame>
  );
}

/** A view with its types closed inside, for the shared pages. */
export const openView = <R, S>(view: RecordView<R, S>, noun: string, title: (record: R) => string, field = ''): OpenView => ({
  starts: (cards) => view.starts?.(cards as readonly S[]) ?? [],
  empty: view.empty,
  read: (stored) => view.schema.parse(stored),
  store: (at) => {
    if (view.store) return view.store(at) as Store<unknown>;
    return sheetStore<R>({
      ...at,
      parse: (raw) => view.schema.parse(raw),
      summary: (r) => view.summary(r) as object,
      field,
    }) as Store<unknown>;
  },
  fromFile: view.fromFile,
  Page: (props) => (
    <RecordPage
      view={view}
      noun={noun}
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
