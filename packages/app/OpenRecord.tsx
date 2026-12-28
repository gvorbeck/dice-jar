import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorNote, Loading, useLoad, useSub } from '@dice-jar/browser';
import { DamagedSheet } from '@dice-jar/firebase';
import { gameUrl } from '@dice-jar/game-id';
import { isLocked, LockedGame, usePremium } from '@dice-jar/supporter';
import { useGameFile } from './context';
import { app } from './firebase';
import { Frame, Notice } from './Frame';
import { sellsPremium } from './GameTools';
import { RollsContext } from './records';
import { storeOf } from './store';
import type { AnyRecord, OpenProps, OpenView, Store } from './types';

interface Props {
  record: AnyRecord;
  view: OpenView;
  store: Store<unknown>;
}

/** The page of one record: loads it, or says why it cannot open. */
export default function OpenRecord({ record, view, store }: Props) {
  const { gameId = '', id = '' } = useParams();
  const { game } = useGameFile();
  const key = `${gameId}/${id}`;
  const { data, error } = useLoad(key, () => store.load(gameId, id));
  const noun = record.noun.toLowerCase();
  const word = (game.words?.game ?? 'Game').toLowerCase();
  const back = (
    <Link className="back" to={gameUrl(gameId)}>
      Back to {word} {gameId}
    </Link>
  );

  if (isLocked(error))
    return (
      <Notice title={`Locked ${word}`}>
        <LockedGame app={app} gameId={gameId} ownerReset={!!game.freePassword} />
      </Notice>
    );
  if (error)
    return (
      <Notice title={`Cannot open ${noun}`}>
        <ErrorNote>
          {error instanceof DamagedSheet
            ? `This ${noun}'s saved data is damaged and can't be opened.`
            : `This ${noun} could not be loaded. Check your connection and reload.`}
        </ErrorNote>
        {back}
      </Notice>
    );
  if (data === undefined)
    return (
      <Frame page="record" record={record.path}>
        <Loading what={noun} />
      </Frame>
    );
  if (data === null)
    return (
      <Notice title={`No such ${noun}`}>
        <p>
          This {word} has no {noun} with that ID.
        </p>
        {back}
      </Notice>
    );
  return <Open key={key} gameId={gameId} id={id} init={data} back={back} record={record} view={view} store={store} />;
}

// shortcut: the sections get the rolls of the game and not its other records; the first section that needs them adds the lists (issue 257, step 8).
function Open({
  gameId,
  id,
  init,
  back,
  record,
  view,
  store,
}: Props & Pick<OpenProps<unknown>, 'init' | 'back'> & { gameId: string; id: string }) {
  const { game } = useGameFile();
  const [{ subGame, subRolls, logRoll }] = useState(() => storeOf(game));
  const info = useSub(gameId, subGame);
  const rolls = useSub(gameId, subRolls);
  const bought = usePremium(app, gameId, info.data?.supporterUntil ?? null);
  const watch = useCallback(
    (onRemote: Parameters<OpenProps<unknown>['watch']>[0]) => store.watch(gameId, id, onRemote),
    [store, gameId, id],
  );
  return (
    <RollsContext value={rolls.data}>
      <view.Page
        path={record.path}
        init={init}
        save={(value) => store.save(gameId, id, value)}
        watch={watch}
        deleteIfBlank={(isBlank) => store.deleteIfBlank(gameId, id, isBlank)}
        log={(roll) => logRoll(gameId, { ...roll, characterId: id })}
        back={back}
        canPrint={bought || !sellsPremium()}
      />
    </RollsContext>
  );
}
