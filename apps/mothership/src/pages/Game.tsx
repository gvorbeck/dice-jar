import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CopyButton,
  ErrorNote,
  Hint,
  Loading,
  rememberId,
  rollTime,
  useFocusAfterRemoval,
  useRun,
  useSlow,
  SubList,
} from '@dice-jar/browser';
import { createGame, deleteCharacter, useCharacters, useGameExists, useRolls, type CharacterCard } from '@/lib/games';
import { isOpenableId, MIN_GAME_ID } from '@dice-jar/game-id';
import { RECENT_GAMES } from '@/lib/gameId';
import { characterUrl, gameUrl, MAX_ID } from '@/lib/paths';
import { classById } from '@/rules/data/classes';
import { LogText, Panel } from '@/ui/bits';
import { Monitor } from '@/ui/Monitor';
import { Notice, Page } from './Page';

// Lazy: the dialog brings in react-aria, which this page otherwise doesn't load. Delete loads it through run() first, so a failed load shows an inline error instead of crashing the page.
const ConfirmDialog = lazy(() => import('@dice-jar/browser').then((m) => ({ default: m.ConfirmDialog })));

const FAILED = 'Something went wrong. Check your connection and try again.';

export default function Game() {
  const { gameId = '' } = useParams();
  const nav = useNavigate();
  const exists = useGameExists(gameId);
  const characters = useCharacters(gameId);
  const rolls = useRolls(gameId);
  const slow = useSlow(gameId);
  const { busy, err, run } = useRun(FAILED);
  const [doomed, setDoomed] = useState<CharacterCard | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const { target: newCharacter, removing } = useFocusAfterRemoval(characters.data);
  const has = (id: string) => !characters.data || characters.data.some((c) => c.id === id);
  const link = location.origin + gameUrl(gameId); // no query or hash the visitor arrived with
  useEffect(() => {
    if (exists.data) rememberId(RECENT_GAMES, gameId);
  }, [exists.data, gameId]);

  // Not awaited: the write only settles once the server acknowledges it, which never happens offline. The list updates from the local cache.
  const remove = (c: CharacterCard) => {
    removing(c.id);
    setDeleteFailed(false);
    deleteCharacter(gameId, c.id).catch(() => setDeleteFailed(true));
  };
  // The sheet model is loaded on demand so this page stays small.
  const add = () =>
    run(async () => {
      const { createCharacter } = await import('@/lib/characters');
      nav(characterUrl(gameId, createCharacter(gameId)));
    });

  if (exists.error)
    return (
      <Notice page={gameId} title="NO SIGNAL">
        <p className="warn">Could not load crew {gameId}. Check your connection and reload.</p>
      </Notice>
    );
  if (exists.data === undefined)
    return (
      <Page title={gameId}>
        <Loading what="crew" />
        <ErrorNote>{slow && 'Still trying to reach the crew. Check your connection.'}</ErrorNote>
      </Page>
    );
  if (!exists.data) {
    const valid = isOpenableId(gameId, MAX_ID);
    return (
      <Notice page={gameId} title="NO SUCH CREW">
        <p>
          No crew has the ID <b>{gameId}</b>.
        </p>
        <div className="row">
          <button className="btn" data-variant="primary" onClick={() => run(() => createGame(gameId))} disabled={busy || !valid}>
            CREATE CREW {gameId}
          </button>
          <Link className="btn" to="/">
            BACK
          </Link>
        </div>
        {!valid && <Hint>IDs use lowercase letters, numbers and dashes, at least {MIN_GAME_ID} characters.</Hint>}
        <ErrorNote>{err}</ErrorNote>
      </Notice>
    );
  }

  return (
    <Page title={gameId} status={`CREW ${gameId}`}>
      <div className="crew-head">
        <h1 className="crew-head__title">CREW VITALS</h1>
        <div className="row">
          <CopyButton text={() => link} label="COPY CREW LINK" />
          <button ref={newCharacter} className="btn" onClick={add} disabled={busy}>
            NEW CHARACTER
          </button>
        </div>
      </div>
      <p className="dim">Anyone with this link can see the crew's characters and rolls. Send it to your table.</p>
      <ErrorNote>{err}</ErrorNote>
      <ErrorNote>{deleteFailed && 'Could not delete the character. Check your connection and try again.'}</ErrorNote>

      <section aria-labelledby="characters">
        <h2 id="characters" className="sr-only">
          Characters
        </h2>
        <SubList sub={characters} error="Could not load characters. Reload to retry." empty="No characters yet.">
          {(list) => (
            <ul className="crew">
              {list.map((c) => {
                const dying = c.healthMax > 0 && c.wounds >= c.woundsMax;
                return (
                  <li key={c.id} className="crew-card">
                    <span className="crew-card__class">{classById(c.className)?.name.toUpperCase() ?? 'NO CLASS'}</span>
                    <Monitor
                      stress={c.stress}
                      flat={dying}
                      android={c.className === 'android'}
                      tag={
                        <Link className="crew-card__name" to={characterUrl(gameId, c.id)}>
                          {c.name.trim() || 'UNNAMED'}
                        </Link>
                      }
                      size="card"
                    />
                    <div className="crew-card__foot">
                      <span className="crew-card__line" data-alert={dying || undefined}>
                        {!c.healthMax ? 'NOT FINISHED' : dying ? 'DEATH SAVE' : `HEALTH ${c.health} · STRESS ${c.stress}`}
                      </span>
                      <button
                        className="btn"
                        data-variant="link"
                        onClick={() =>
                          run(async () => {
                            await import('@/ui');
                            setDoomed(c);
                          })
                        }
                        disabled={busy}
                        aria-label={`Delete ${c.name.trim() || 'unnamed character'}`}
                      >
                        DELETE
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SubList>
        {doomed && (
          <Suspense>
            <ConfirmDialog title="Delete this character?" confirm="Delete" onClose={() => setDoomed(null)} onConfirm={() => remove(doomed)}>
              Delete {doomed.name.trim() || 'this character'} for everyone in this crew? This cannot be undone. Their past rolls stay in the
              log.
            </ConfirmDialog>
          </Suspense>
        )}
      </section>

      <Panel title="TERMINAL" code="NEWEST FIRST" titleId="log">
        <SubList
          sub={rolls}
          error="Could not load the roll log. Reload to retry."
          empty="No rolls yet. Rolls made on a sheet appear here for everyone."
        >
          {(list) => (
            <ol className="log">
              {list.map((r) => (
                <li key={r.id} className="log__line">
                  <span aria-hidden="true">&gt; </span>
                  <span className="dim">{rollTime(r.createdAt)}</span>{' '}
                  {has(r.characterId) ? (
                    <Link to={characterUrl(gameId, r.characterId)}>{r.characterName.trim() || 'UNNAMED'}</Link>
                  ) : (
                    <span>
                      {r.characterName.trim() || 'UNNAMED'}
                      <span className="sr-only"> (deleted)</span>
                    </span>
                  )}
                  {' · '}
                  <LogText text={r.detail} />
                </li>
              ))}
            </ol>
          )}
        </SubList>
      </Panel>
    </Page>
  );
}
