import { Suspense, useEffect, useState, type ComponentType } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, CopyButton, ErrorNote, Hint, Loading, useRun, useSub } from '@dice-jar/browser';
import type { GameInfo } from '@dice-jar/firebase';
import { gameUrl, isOpenableId, MIN_GAME_ID, slugifyGameId, withRandomEnding } from '@dice-jar/game-id';
import { FREE_CHARACTERS } from '@dice-jar/firebase/limits';
import { FREE_CHARACTERS_NOTE, isLocked, LockedGame, usePremium } from './Premium';
import { Block } from './Block';
import { useGameFile } from './context';
import { app } from './firebase';
import { Frame, Notice } from './Frame';
import { GameTools, sellsPremium } from './GameTools';
import { NewId } from './NewId';
import { RecordList } from './RecordList';
import { GameDocContext, RecordsContext, RollsContext, type Lists } from './records';
import { RollLog } from './RollLog';
import { createGame, storeOf } from './store';
import type { CardsProps, Panel, Result, SectionProps, StartProps, TitleProps } from './types';
import { rememberId } from './recentIds';
import { useSlow } from './gamePage';

type Panels = Panel[] | undefined;
/** The lists, and the questions of "New", that a game draws itself, by the path of the record. */
type Cards = { path: string; List?: ComponentType<CardsProps> | undefined; Form?: ComponentType<StartProps> | undefined }[];
const PLAIN: Cards = [];
type Title = ComponentType<TitleProps> | undefined;

/** The page of one game: the sections of the game itself, a list for each record, the roll log and the tools. */
export default function Game({ panels, cards = PLAIN, Title }: { panels?: Panels; cards?: Cards; Title?: Title }) {
  const { gameId = '' } = useParams();
  const { game } = useGameFile();
  const [store] = useState(() => storeOf(game));
  const info = useSub(gameId, store.subGame);
  const slow = useSlow(gameId);
  const noun = (game.words?.game ?? 'Game').toLowerCase();

  if (isLocked(info.error))
    return (
      <Notice tab={gameId} title={`Locked ${noun}`}>
        <LockedGame app={app} gameId={gameId} ownerReset={!!game.freePassword} />
      </Notice>
    );
  if (info.error)
    return (
      <Notice tab={gameId} title={`Cannot reach ${noun}`}>
        <p className="warn">
          Could not load {noun} {gameId}. Check your connection and reload.
        </p>
      </Notice>
    );
  if (info.data === undefined)
    return (
      <Frame page="game" title={gameId}>
        <Loading what={noun} />
        <ErrorNote>{slow && `Still trying to reach the ${noun}. Check your connection.`}</ErrorNote>
      </Frame>
    );
  if (info.data && game.doc && !game.doc.readable(info.data.stored))
    return (
      <Notice tab={gameId} title={`Cannot open ${noun}`}>
        <p className="warn">The data of this {noun} couldn't be read. Reload the page to get the newest version of the app.</p>
      </Notice>
    );
  return info.data ? (
    <Found gameId={gameId} info={info.data} store={store} panels={panels} cards={cards} Title={Title} />
  ) : (
    <Missing gameId={gameId} noun={noun} />
  );
}

/** No game has this ID. A typed ID gets a random ending, so that nobody finds the game by guessing its name. */
function Missing({ gameId, noun }: { gameId: string; noun: string }) {
  const { game } = useGameFile();
  const nav = useNavigate();
  const { busy, err, run } = useRun('Something went wrong. Check your connection and try again.');
  const slug = slugifyGameId(gameId);
  const valid = isOpenableId(slug);
  const create = () =>
    run(async () => {
      const id = withRandomEnding(slug);
      await createGame(game, id);
      void nav(gameUrl(id), { replace: true, state: { isNew: true } });
    });
  return (
    <Notice tab={gameId} title={`No such ${noun}`}>
      <p>
        No {noun} has the ID <b>{gameId}</b>.
      </p>
      <div className="row">
        <Button onPress={create} disabled={busy || !valid}>
          Create {noun} {slug || gameId}
        </Button>
        <Link className="btn" to="/">
          Back
        </Link>
      </div>
      <Hint>
        {valid
          ? 'The new ID gets a short random ending, so that it is hard to guess.'
          : `IDs use lowercase letters, numbers and dashes, at least ${MIN_GAME_ID} characters.`}
      </Hint>
      <ErrorNote>{err}</ErrorNote>
    </Notice>
  );
}

const NO_LISTS: Lists = {};
interface FoundProps {
  gameId: string;
  info: GameInfo;
  store: ReturnType<typeof storeOf>;
  panels: Panels;
  cards: Cards;
  Title: Title;
}
function Found({ gameId, info, store, panels, cards, Title }: FoundProps) {
  const { game } = useGameFile();
  const word = game.words?.game ?? 'Game';
  const noun = word.toLowerCase();
  const lists = useSub(gameId, store.subRecords).data ?? NO_LISTS;
  const rolls = useSub(gameId, store.subRolls);
  const bought = usePremium(app, gameId, info.supporterUntil);
  const premium = bought || !sellsPremium();
  const [last, setLast] = useState<Result<null>>();
  const records = game.records.filter((r) => !r.single); // the ones with a list
  const [first] = records; // the characters: the free limit counts them
  const plural = (first?.plural ?? 'Characters').toLowerCase();
  const held = first ? (lists[first.path]?.data?.length ?? 0) : 0;
  const full = !premium && held >= FREE_CHARACTERS && FREE_CHARACTERS_NOTE;
  const mark = bought && <span className="premium-mark" role="img" aria-label="Premium game" title="Premium game" />;
  const own = panels?.filter((p) => premium || !p.premium);
  const link = location.origin + gameUrl(gameId); // no query or hash the visitor arrived with
  useEffect(() => rememberId(game.recentKey, gameId), [game.recentKey, gameId]);
  return (
    <Frame page="game" title={gameId}>
      <NewId gameId={gameId} word={word} />
      <GameDocContext value={info.stored}>
        <RecordsContext value={lists}>
          <RollsContext value={rolls.data}>
            {Title ? (
              <Title mark={mark} premium={premium} />
            ) : (
              <>
                <h1 className="page__title">
                  {word} {gameId}
                  {mark}
                </h1>
                <Hint>
                  {info.locked
                    ? `Only players who typed the password can see the ${noun}, and change or delete its ${plural}. Share the link and the password with your table.`
                    : `Anyone with this link can see the ${noun}, and change or delete its ${plural}. Share it only with your table.`}
                </Hint>
                <div className="row">
                  <code className="link">{link}</code>
                  <CopyButton className="btn--copy" text={() => link} label={`Copy ${noun} link`} />
                </div>
              </>
            )}
            <div className="sections">
              {panels && <output className="result">{last && `${last.label}: ${last.detail}`}</output>}
              <PanelList panels={own?.filter((p) => p.first)} act={setLast} />
              {records.map((r) => {
                const own = cards.find(({ path }) => path === r.path);
                return (
                  <RecordList
                    key={r.path}
                    gameId={gameId}
                    record={r}
                    word={noun}
                    full={r === first && full}
                    List={own?.List}
                    StartForm={own?.Form}
                  />
                );
              })}
              <RollLog
                key={String(info.stored['restoreToken'])} // a restore replaces the log, so the older rolls on the page go
                gameId={gameId}
                title={game.words?.log ?? 'Roll log'}
                rolls={rolls}
                older={store.olderRolls}
                whole={premium}
                records={records}
              />
              <PanelList panels={own?.filter((p) => !p.first)} act={setLast} />
              <GameTools gameId={gameId} game={game} store={store} premium={premium} locked={info.locked} />
            </div>
          </RollsContext>
        </RecordsContext>
      </GameDocContext>
    </Frame>
  );
}

/** The sections that only this game has. They have no record of their own, and what they do is shown and not logged. */
function PanelList({ panels = [], act }: { panels: Panels; act: SectionProps<null>['act'] }) {
  const props: SectionProps<null> = { record: null, field: (name: never) => name, up: () => {}, act };
  return panels.map(({ id, title, source, Body }) => (
    <Block key={id} id={id} title={title} source={source}>
      <Suspense>
        <Body {...props} />
      </Suspense>
    </Block>
  ));
}
