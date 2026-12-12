import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDebouncedSave, useLoad, useWriteStatus, Loading } from '@dice-jar/browser';
import { DamagedSheet } from '@dice-jar/firebase';
import { deleteCharacterIfBlank, loadCharacter, saveCharacter } from '@/lib/characters';
import { logRoll, useRolls } from '@/lib/games';
import { gameUrl } from '@dice-jar/game-id';
import { isBlank, isCreated, type Character as Sheet_ } from '@/model/character';
import { Creator } from '@/Creator';
import { Sheet } from '@/Sheet';
import type { Up } from '@/ui';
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
  const [c, setC] = useState(init);
  const [mode, setMode] = useState<'create' | 'sheet'>(isCreated(init) ? 'sheet' : 'create');
  const rolls = useRolls(gameId).data;
  const { failed, track } = useWriteStatus('character'); // a roll is never retried, so its warning stays until a later roll is logged
  const [saved, setSaved] = useState<'' | 'saving' | 'saved'>(''); // '' until the first edit, and after a failed write (the warning says so)
  const up: Up = (fn) => {
    setSaved('saving');
    setC((prev) => {
      const d = structuredClone(prev);
      fn(d);
      return d;
    });
  };

  // Each change is written once it has been still for a moment, and at once when the page hides or closes. What was loaded isn't written back.
  // A save resolves once queued, because offline the server's answer can take any time and waiting for it would hold every later edit in memory.
  // shortcut: a write the server refuses is reported but not retried by the hook; the next edit resends it through the diff.
  const { onChange: save } = useDebouncedSave((v: Sheet_) => {
    void track('save', saveCharacter(gameId, id, v)).then((ok) => setSaved(ok ? 'saved' : ''));
    return Promise.resolve();
  }, 600);
  useEffect(() => void (c !== init && save(c)), [c, init, save]);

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
            <button className="btn" onClick={() => setMode('create')}>
              EDIT CHARACTER
            </button>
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
