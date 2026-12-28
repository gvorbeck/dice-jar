import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { saveText, useDeleteIfLeftBlank, useLoad, useSheetEdits, Loading, Button } from '@dice-jar/browser';
import { Frame, Notice } from '@dice-jar/app';
import { DamagedSheet } from '@dice-jar/firebase';
import { LockedGame, isLocked, usePremium } from '@dice-jar/supporter';
import { app } from '@/lib/firebase';
import { crewStatus } from '@/ui/bits';
import { deleteCharacterIfBlank, loadCharacter, saveCharacter } from '@/lib/characters';
import { logRoll, useGame, useRolls } from '@/lib/games';
import { gameUrl } from '@dice-jar/game-id';
import { isBlank, isCreated, type Character as Sheet_ } from '@/model/character';
import { Creator } from '@/Creator';
import { Sheet } from '@/Sheet';

export default function Character() {
  const { gameId = '', characterId = '' } = useParams();
  const key = `${gameId}/${characterId}`;
  const s = useLoad(key, () => loadCharacter(gameId, characterId));

  if (!s.error && s.data === undefined)
    return (
      <Frame page="record" record="c">
        <Loading what="character" />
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
      <Notice title={s.error ? 'Cannot open character' : 'No such character'}>
        <p data-warn={s.error ? true : undefined}>
          {s.error instanceof DamagedSheet
            ? "This character's saved data is damaged and can't be opened."
            : s.error
              ? 'This character could not be loaded. Check your connection and reload.'
              : 'This crew has no character with that ID.'}
        </p>
        <Link className="btn" to={gameUrl(gameId)}>
          BACK TO CREW {gameId}
        </Link>
      </Notice>
    );
  return <Body key={key} gameId={gameId} id={characterId} init={s.data} />;
}

/** One character, loaded once. Local state is the source of truth while the page is open; changes are written back as they settle. */
function Body({ gameId, id, init }: { gameId: string; id: string; init: Sheet_ }) {
  // A roll is never retried, so its warning stays until a later roll is logged.
  const { value: c, up, saved, failed, track } = useSheetEdits(init, (v: Sheet_) => saveCharacter(gameId, id, v), 'character');
  const [mode, setMode] = useState<'create' | 'sheet'>(isCreated(init) ? 'sheet' : 'create');
  const rolls = useRolls(gameId).data;
  const game = useGame(gameId);
  const premium = usePremium(app, gameId, game.data?.supporterUntil ?? null);

  useDeleteIfLeftBlank(c, isBlank, () => deleteCharacterIfBlank(gameId, id));

  const said = saved === 'saved' && !isCreated(c) ? 'Draft saved' : saveText(saved); // a finished character in EDIT CHARACTER saves to the live sheet
  const handleDone = () => {
    up((d) => void (d.created = true));
    setMode('sheet');
  };
  return (
    <Frame page="record" record="c" title={c.name.trim() || 'Unnamed'} status={crewStatus(gameId, said)}>
      <Link className="back noprint" to={gameUrl(gameId)}>
        &lt; BACK TO CREW
      </Link>
      <p className="warn" role="alert">
        {failed}
      </p>
      {mode === 'create' ? (
        <Creator c={c} up={up} onDone={handleDone} />
      ) : (
        <>
          <div className="sheet-head">
            <h1 className="sheet-head__name">{c.name.trim() || 'UNNAMED'}</h1>
            <div className="sheet-head__tools noprint">
              {/* shortcut: only the button is a premium feature; the browser's own Print menu still prints the sheet (issue #135). */}
              {import.meta.env['VITE_SUPPORTER'] && premium && <Button onPress={() => window.print()}>PRINT / PDF</Button>}
              <Button onPress={() => setMode('create')}>EDIT CHARACTER</Button>
            </div>
          </div>
          <Sheet
            c={c}
            up={up}
            characterId={id}
            rolls={rolls}
            onRoll={(label, detail, total) =>
              track('roll', logRoll(gameId, { characterId: id, characterName: c.name, label, detail, total }))
            }
          />
        </>
      )}
    </Frame>
  );
}
