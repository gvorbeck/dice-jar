import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLoad, useSheetEdits, Loading, Button } from '@dice-jar/browser';
import { DamagedSheet } from '@dice-jar/firebase';
import { deleteCharacterIfBlank, loadCharacter, saveCharacter } from '@/lib/characters';
import { logRoll, useRolls } from '@/lib/games';
import { gameUrl } from '@dice-jar/game-id';
import { isBlank, isCreated, type Character as Sheet_ } from '@/model/character';
import { Creator } from '@/Creator';
import { Sheet } from '@/Sheet';
import { Notice, Page } from './Page';

export default function Character() {
  const { gameId = '', characterId = '' } = useParams();
  const key = `${gameId}/${characterId}`;
  const s = useLoad(key, () => loadCharacter(gameId, characterId));

  if (!s.error && s.data === undefined)
    return (
      <Page>
        <Loading what="character" />
      </Page>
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

  // A character left before anything was rolled or written is deleted, so the crew doesn't keep a card nobody made.
  // The delete waits a tick so StrictMode's dev-only unmount and remount cancels it, and it checks the stored sheet is still blank (another tab may have filled it in).
  // shortcut: only leaving within the app counts; a closed tab still leaves the card (pagehide would also fire on reload, deleting it from under
  // the reloaded page). Sweep old blank characters from the crew page if strays pile up.
  const latest = useRef(c);
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => void (latest.current = c), [c]);
  useEffect(() => {
    clearTimeout(pending.current);
    return () => {
      pending.current = setTimeout(() => void (isBlank(latest.current) && deleteCharacterIfBlank(gameId, id).catch(console.error)));
    };
  }, [gameId, id]);

  const draft = isCreated(c) ? 'SAVED' : 'DRAFT SAVED'; // a finished character in EDIT CHARACTER saves to the live sheet
  return (
    <Page
      title={c.name.trim() || 'Unnamed'}
      status={`CREW ${gameId}${saved === 'saved' ? ` · ${draft}` : saved === 'saving' ? ' · SAVING…' : ''}`}
    >
      <Link className="back" to={gameUrl(gameId)}>
        &lt; BACK TO CREW
      </Link>
      <p className="warn" role="alert">
        {failed}
      </p>
      {mode === 'create' ? (
        <Creator
          c={c}
          up={up}
          onDone={() => {
            up((d) => void (d.created = true));
            setMode('sheet');
          }}
        />
      ) : (
        <>
          <div className="sheet-head">
            <h1 className="sheet-head__name">{c.name.trim() || 'UNNAMED'}</h1>
            <Button onPress={() => setMode('create')}>EDIT CHARACTER</Button>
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
    </Page>
  );
}
