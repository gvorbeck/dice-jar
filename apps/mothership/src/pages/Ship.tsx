import { Link, useParams } from 'react-router-dom';
import { LockedGame, isLocked } from '@dice-jar/supporter';
import { app } from '@/lib/firebase';
import { crewStatus } from '@/ui/bits';
import { saveText, useLoad, useSheetEdits, Loading } from '@dice-jar/browser';
import { Frame, Notice } from '@dice-jar/app';
import { DamagedSheet } from '@dice-jar/firebase';
import { gameUrl } from '@dice-jar/game-id';
import { logRoll, useRolls } from '@/lib/games';
import { loadShip, saveShip } from '@/lib/ships';
import type { Ship as Manifest_ } from '@/model/ship';
import { Manifest } from '@/Manifest';
import { Scope } from '@/ui/Scope';

export default function Ship() {
  const { gameId = '', shipId = '' } = useParams();
  const key = `${gameId}/${shipId}`;
  const s = useLoad(key, () => loadShip(gameId, shipId));

  if (!s.error && s.data === undefined)
    return (
      <Frame page="record" record="s">
        <Loading what="ship" />
      </Frame>
    );
  if (isLocked(s.error))
    return (
      <Notice title="LOCKED CREW">
        <LockedGame app={app} gameId={gameId} />
      </Notice>
    );
  if (s.error || !s.data)
    return (
      <Notice title={s.error ? 'Cannot open ship' : 'No such ship'}>
        <p data-warn={s.error ? true : undefined}>
          {s.error instanceof DamagedSheet
            ? "This ship's saved data is damaged and can't be opened."
            : s.error
              ? 'This ship could not be loaded. Check your connection and reload.'
              : 'This crew has no ship with that ID.'}
        </p>
        <Link className="btn" to={gameUrl(gameId)}>
          BACK TO CREW {gameId}
        </Link>
      </Notice>
    );
  return <Body key={key} gameId={gameId} id={shipId} init={s.data} />;
}

/** One ship, loaded once and edited like a character sheet. */
function Body({ gameId, id, init }: { gameId: string; id: string; init: Manifest_ }) {
  // A roll is never retried, so its warning stays until a later roll is logged.
  const rolls = useRolls(gameId).data;
  const { value: s, up, saved, failed, track } = useSheetEdits(init, (v: Manifest_) => saveShip(gameId, id, v), 'ship');
  return (
    <Frame page="record" record="s" title={s.name.trim() || 'Unnamed ship'} status={crewStatus(gameId, saveText(saved))}>
      <Link className="back" to={gameUrl(gameId)}>
        &lt; BACK TO CREW
      </Link>
      <p className="warn" role="alert">
        {failed}
      </p>
      <div className="sheet-head">
        <h1 className="sheet-head__name">{s.name.trim() || 'UNNAMED'}</h1>
        <Scope s={s} />
      </div>
      <Manifest
        s={s}
        up={up}
        shipId={id}
        rolls={rolls}
        onRoll={(label, detail, total) => track('roll', logRoll(gameId, { characterId: id, characterName: s.name, label, detail, total }))}
      />
    </Frame>
  );
}
