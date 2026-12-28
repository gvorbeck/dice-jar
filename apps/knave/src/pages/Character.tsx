import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, useDeleteIfLeftBlank, useLoad, useSheetEdits, Loading } from '@dice-jar/browser';
import { Frame, Notice } from '@dice-jar/app';
import { LockedGame, isLocked, usePremium } from '@dice-jar/supporter';
import { app } from '@/lib/firebase';
import { DamagedSheet } from '@dice-jar/firebase';
import { deleteCharacterIfBlank, loadCharacter, saveCharacter, watchCharacter } from '@/lib/characters';
import { logRoll, useGame } from '@/lib/games';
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
      <Notice title="Locked game">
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
              : 'This game has no character with that ID.'}
        </p>
        <Link className="btn" to={gameUrl(gameId)}>
          Back to game {gameId}
        </Link>
      </Notice>
    );
  return <Body key={key} gameId={gameId} id={characterId} init={s.data} />;
}

/** One character, loaded once. Local state is the source of truth while the page is open; changes are written back as they settle. */
function Body({ gameId, id, init }: { gameId: string; id: string; init: Sheet_ }) {
  // A roll is never retried, so its warning stays until a later roll is logged.
  // Changes someone else saves (the Discord bot, another device) merge into the open sheet, so a save can't write a stale copy over them.
  const watch = useCallback((onRemote: Parameters<typeof watchCharacter>[2]) => watchCharacter(gameId, id, onRemote), [gameId, id]);
  const save = (v: Sheet_) => saveCharacter(gameId, id, v);
  const { value: c, up, saved, failed, track } = useSheetEdits(init, save, 'character', watch);
  const [mode, setMode] = useState<'create' | 'sheet'>(isCreated(init) ? 'sheet' : 'create');
  useDeleteIfLeftBlank(c, isBlank, () => deleteCharacterIfBlank(gameId, id));
  const game = useGame(gameId);
  const premium = usePremium(app, gameId, game.data?.supporterUntil ?? null);

  const handleDone = () => {
    up((d) => void (d.created = true));
    setMode('sheet');
  };
  return (
    <Frame page="record" record="c" title={c.name.trim() || 'Unnamed'}>
      <div className="sheet-tools noprint">
        <Link className="back" to={gameUrl(gameId)}>
          Back to game {gameId}
        </Link>
        {/* shortcut: only the button is a premium feature; the browser's own Print menu still prints the sheet (issue #135). */}
        {import.meta.env['VITE_SUPPORTER'] && premium && mode === 'sheet' && <Button onPress={() => window.print()}>Print / PDF</Button>}
      </div>
      {mode === 'create' ? (
        <Creator c={c} up={up} onDone={handleDone} />
      ) : (
        <Sheet
          c={c}
          up={up}
          saved={saved}
          failed={failed}
          onRoll={(label, detail, total) =>
            track('roll', logRoll(gameId, { characterId: id, characterName: c.name, label, detail, total }))
          }
        />
      )}
    </Frame>
  );
}
