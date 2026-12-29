import { lazy, StrictMode, Suspense, useState, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import type { DocumentData } from 'firebase/firestore';
import { ToastEntry, ToastProvider } from '@dice-jar/browser';
import { GameContext } from './context';
import { defineGame, Frame, useSectionProps, type AnyRecord, type Result, type Section } from './index';
import { z } from 'zod';
import { GameDocContext, RecordsContext, RollsContext, type Lists, type Stored } from './records';
import { Sections } from './Sections';

const ROLLS = [
  {
    id: 'r1',
    characterId: 'x',
    characterName: 'Grin',
    label: 'Strength test',
    detail: 'd20 14 + 1 = 15: success',
    total: 15,
    createdAt: 2,
  },
  { id: 'r2', characterId: 'y', characterName: '', label: 'd6', detail: '4 = 4', total: 4, createdAt: 1 },
];

/** Stands in for the part of the Game page that shows `panels`. */
function Panels({ sections }: { sections: Section<null>[] }) {
  const [last, setLast] = useState<Result<null>>();
  const props = useSectionProps(z.null(), null, () => {}, setLast);
  return (
    <>
      <h1 className="page__title">Game</h1>
      <output className="result">{last && `${last.label}: ${last.detail}`}</output>
      <Sections label="Sections" sections={sections} props={props} />
    </>
  );
}

interface Others {
  /** The lists of the game, by the path of the record. */
  lists?: Record<string, Stored[]>;
  /** The game document. */
  doc?: DocumentData;
}
const NONE: Others = {};
const ALONE = () => () => {}; // no one else has the draft
const DONE = () => Promise.resolve();
const asLists = (others: Record<string, Stored[]>): Lists =>
  Object.fromEntries(Object.entries(others).map(([path, data]) => [path, { data }]));
const game = defineGame({
  app: 'draft',
  site: { name: 'Game app', sep: ' · ' },
  recentKey: 'draft.games',
  idWords: () => Promise.resolve([]),
  records: [],
  legal: () => null,
});

/** Stands in for startApp: `?p=<path>&s=<start>` makes or opens a record, `?panels` shows the panels, sessionStorage is the store. `useOthers` is a hook: the rest of the game. */
export function mount(records: AnyRecord[], useOthers: () => Others = () => NONE, panels?: () => Promise<{ default: Section<null>[] }>) {
  const q = new URLSearchParams(location.search);
  const record = records.find((r) => r.path === q.get('p')) ?? records[0]!;
  const write = (v: unknown) => Promise.resolve(sessionStorage.setItem(record.path, JSON.stringify(v)));
  const Page: ComponentType = lazy(async () => {
    if (panels && q.has('panels')) {
      const { default: sections } = await panels();
      return {
        default: () => (
          <Frame page="game">
            <Panels sections={sections} />
          </Frame>
        ),
      };
    }
    const view = await record.load();
    const init = view.read(JSON.parse(sessionStorage.getItem(record.path) ?? 'null') ?? view.empty(q.get('s') ?? undefined));
    document.body.dataset['starts'] = view
      .starts([{ playbook: 'fox' }])
      .map((s) => s.label)
      .join('|');
    return {
      default: () => (
        <view.Page path={record.path} init={init} save={write} watch={ALONE} deleteIfBlank={DONE} log={DONE} back={null} canPrint={false} />
      ),
    };
  });
  const Game = ({ children }: { children: ReactNode }) => {
    const { lists = {}, doc = {} } = useOthers();
    return (
      <GameDocContext value={doc}>
        <RecordsContext value={asLists(lists)}>{children}</RecordsContext>
      </GameDocContext>
    );
  };
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <GameContext value={{ game, home: 'Draft' }}>
          <ToastProvider Entry={ToastEntry}>
            <Suspense fallback="Loading">
              <Game>
                <RollsContext value={ROLLS}>
                  <Page />
                </RollsContext>
              </Game>
            </Suspense>
          </ToastProvider>
        </GameContext>
      </BrowserRouter>
    </StrictMode>,
  );
}
