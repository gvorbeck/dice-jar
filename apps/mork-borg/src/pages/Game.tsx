import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CopyButton,
  downloadJson,
  ErrorNote,
  GameBackup,
  Hint,
  Loading,
  rememberId,
  rollTime,
  useFocusAfterRemoval,
  useOlderPages,
  useRun,
  useSlow,
  SubList,
  Button,
} from '@dice-jar/browser';
import {
  FREE_CHARACTERS,
  FREE_CHARACTERS_NOTE,
  GameLockSection,
  LockedGame,
  SupporterSection,
  isLocked,
  usePremium,
} from '@dice-jar/supporter';
import { app } from '@/lib/firebase';
import {
  addCharacters,
  createGame,
  deleteCharacter,
  exportGame,
  olderRolls,
  useCharacters,
  useGame,
  useRolls,
  type CharacterCard,
} from '@/lib/games';
import { characterUrl, gameUrl, isOpenableId, MIN_GAME_ID, withRandomEnding } from '@dice-jar/game-id';
import { RECENT_GAMES } from '@/lib/gameId';
import { Outcome, SectionTitle, Stamp, Tag } from '@/ui/bits';
import { Notice, Page } from './Page';

// Lazy: the dialog brings in react-aria, which this page otherwise doesn't load. Delete loads it through run() first, so a failed load shows an inline error instead of crashing the page.
const ConfirmDialog = lazy(() => import('@dice-jar/browser').then((m) => ({ default: m.ConfirmDialog })));

const FAILED = 'Something went wrong. Check your connection and try again.';

export default function Game() {
  const { gameId = '' } = useParams();
  const nav = useNavigate();
  const game = useGame(gameId);
  const premium = usePremium(app, gameId, game.data?.supporterUntil ?? null);
  const characters = useCharacters(gameId);
  const rolls = useRolls(gameId);
  // shortcut: the character limit is checked in the browser only, so a determined player can get around it (issue #297).
  const full = !!import.meta.env['VITE_SUPPORTER'] && !premium && (characters.data?.length ?? 0) >= FREE_CHARACTERS;
  const loadOlder = useCallback((before: number) => olderRolls(gameId, before), [gameId]);
  const history = useOlderPages(rolls.data ?? [], loadOlder);
  const older = useRun('Could not load older rolls. Check your connection and try again.');
  const slow = useSlow(gameId);
  const { busy, err, run } = useRun(FAILED);
  const [doomed, setDoomed] = useState<CharacterCard | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const { target: newCharacter, removing } = useFocusAfterRemoval(characters.data);
  const has = (id: string) => !characters.data || characters.data.some((c) => c.id === id);
  const link = location.origin + gameUrl(gameId); // no query or hash the visitor arrived with
  useEffect(() => {
    if (game.data) rememberId(RECENT_GAMES, gameId);
  }, [game.data, gameId]);

  // Not awaited: the write only settles once the server acknowledges it, which never happens offline. The list updates from the local cache.
  const remove = (c: CharacterCard) => {
    removing(c.id);
    setDeleteFailed(false);
    deleteCharacter(gameId, c.id).catch(() => setDeleteFailed(true));
  };
  const showOlder = () => older.run(history.more);
  // The sheet model is loaded on demand so this page stays small.
  const add = () =>
    run(async () => {
      const { createCharacter } = await import('@/lib/characters');
      nav(characterUrl(gameId, createCharacter(gameId)));
    });

  if (isLocked(game.error))
    return (
      <Notice page={gameId} title="Locked game">
        <LockedGame app={app} gameId={gameId} />
      </Notice>
    );
  if (game.error)
    return (
      <Notice page={gameId} title="Cannot reach game">
        <p className="warn">Could not load game {gameId}. Check your connection and reload.</p>
      </Notice>
    );
  if (game.data === undefined)
    return (
      <Page title={gameId}>
        <Loading what="game" />
        <ErrorNote>{slow && 'Still trying to reach the game. Check your connection.'}</ErrorNote>
      </Page>
    );
  if (!game.data) {
    const valid = isOpenableId(gameId);
    // A typed ID gets a random ending, so that the game cannot be found by guessing its name.
    const create = () =>
      run(async () => {
        const id = withRandomEnding(gameId);
        await createGame(id);
        nav(gameUrl(id), { replace: true });
      });
    return (
      <Notice page={gameId} title="No such game">
        <p>
          No game has the ID <b>{gameId}</b>.
        </p>
        <div className="row">
          <Button onPress={create} disabled={busy || !valid}>
            Create game {gameId}
          </Button>
          <Link className="btn" data-variant="ghost" to="/">
            Back
          </Link>
        </div>
        <Hint>
          {valid
            ? 'The new game ID gets a short random ending, so that it is hard to guess.'
            : `IDs use lowercase letters, numbers and dashes, at least ${MIN_GAME_ID} characters.`}
        </Hint>
        <ErrorNote>{err}</ErrorNote>
      </Notice>
    );
  }

  const loadBackupReader = async () => {
    const { readBackupFile } = await import('@/lib/characters');
    return (raw: unknown) => readBackupFile(raw, gameId);
  };
  return (
    <Page title={gameId}>
      <h1 className="page-title">
        Game {gameId}
        {import.meta.env['VITE_SUPPORTER'] && premium && (
          <span className="premium-mark" role="img" aria-label="Premium game" title="Premium game" />
        )}
      </h1>
      <p className="dim">
        {game.data.locked
          ? 'Only players who typed the password can see the game, and change or delete its characters. Share the link and the password with your table.'
          : 'Anyone with this link can see the game, and change or delete its characters. Share it only with your table.'}
      </p>
      <div className="row">
        <code className="link">{link}</code>
        <CopyButton variant="ghost" size="sm" text={() => link} label="Copy game link" />
      </div>

      <section aria-labelledby="characters">
        <SectionTitle index="I" id="characters">
          The party
        </SectionTitle>
        <SubList sub={characters} error="Could not load characters. Reload to retry." empty="No characters. Empty, for now.">
          {(list) => (
            <ul className="roster">
              {list.map((c) => {
                const status = !c.hpMax ? 'unfinished' : c.hp < 0 ? 'dead' : c.hp === 0 ? 'broken' : 'alive';
                return (
                  <li key={c.id} className="card" data-status={status}>
                    <div className="card__head grain">
                      <Link className="card__name" to={characterUrl(gameId, c.id)}>
                        {c.name || 'Unnamed'}
                      </Link>
                      <span className="card__class micro-label">{c.className || 'Classless'}</span>
                    </div>
                    <div className="card__body">
                      {c.hpMax > 0 ? (
                        <div className="card__hp">
                          <span className="card__hpnum">{c.hp}</span>
                          <span className="dim small">of {c.hpMax} HP</span>
                        </div>
                      ) : (
                        <p className="dim small">Not yet born.</p>
                      )}
                      <div className="card__tags">
                        {status === 'broken' && (
                          <Tag variant="signal" glyph="‡">
                            Broken
                          </Tag>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onPress={() =>
                          run(async () => {
                            await import('@/ui');
                            setDoomed(c);
                          })
                        }
                        disabled={busy}
                        aria-label={`Delete ${c.name || 'unnamed character'}`}
                      >
                        Delete
                      </Button>
                    </div>
                    {status === 'dead' && <Stamp className="card__stamp">Dead</Stamp>}
                  </li>
                );
              })}
            </ul>
          )}
        </SubList>
        <Button ref={newCharacter} onPress={add} disabled={busy || full}>
          New character
        </Button>
        {full && <Hint>{FREE_CHARACTERS_NOTE}</Hint>}
        <ErrorNote>{err}</ErrorNote>
        <ErrorNote>{deleteFailed && 'Could not delete the character. Check your connection and try again.'}</ErrorNote>
        {doomed && (
          <Suspense>
            <ConfirmDialog title="Bury this character?" confirm="Delete" onClose={() => setDoomed(null)} onConfirm={() => remove(doomed)}>
              Delete {doomed.name || 'this character'} for everyone in this game? This cannot be undone. Their past rolls stay in the log.
            </ConfirmDialog>
          </Suspense>
        )}
      </section>

      <section aria-labelledby="log">
        <SectionTitle index="II" id="log">
          Roll log
        </SectionTitle>
        <SubList
          sub={rolls}
          error="Could not load the roll log. Reload to retry."
          empty="No rolls yet. Rolls made on a sheet appear here for everyone."
        >
          {() => (
            <div className="log">
              <div className="log__head micro-label">Newest first</div>
              <ol>
                {history.list.map((r) => (
                  <li key={r.id}>
                    <span className="log__who">
                      {has(r.characterId) ? (
                        <Link to={characterUrl(gameId, r.characterId)}>{r.characterName || 'Unnamed'}</Link>
                      ) : (
                        <span>
                          {r.characterName || 'Unnamed'}
                          <span className="sr-only"> (deleted)</span>
                        </span>
                      )}
                      {' · '}
                      {r.label}
                    </span>
                    <span className="log__what">
                      {rollTime(r.createdAt)} · <Outcome text={r.detail} />
                    </span>
                    <span className="log__res">{r.total}</span>
                  </li>
                ))}
              </ol>
              {/* shortcut: only the browser holds a free game to the newest 50 rolls; the rules let anyone read the whole log (issue #135). */}
              {import.meta.env['VITE_SUPPORTER'] && premium && !history.done && (
                <Button onPress={showOlder} disabled={older.busy}>
                  Show older rolls
                </Button>
              )}
              <ErrorNote>{older.err}</ErrorNote>
            </div>
          )}
        </SubList>
      </section>
      {/* shortcut: premium features are checked in the browser only, so a determined player can get around it; acceptable for a backup (issue #135). */}
      {import.meta.env['VITE_SUPPORTER'] && premium && (
        <section aria-labelledby="backup">
          <SectionTitle index="III" id="backup">
            Backup
          </SectionTitle>
          <GameBackup
            download={async () => downloadJson(`${gameId}.corpseroll.json`, await exportGame(gameId))}
            // The sheet model loads on demand, so the game page stays small.
            load={loadBackupReader}
            add={(list) => addCharacters(gameId, list)}
            noun={['character', 'characters']}
            fileLabel="Backup file"
          >
            <Hint>
              A backup holds every character and the roll log. Adding from a file skips a character the game already has. The roll log is
              not restored.
            </Hint>
          </GameBackup>
        </section>
      )}
      {/* VITE_SUPPORTER turns premium on for a build: .env.production and .env.emulator set it (issue #135). */}
      {import.meta.env['VITE_SUPPORTER'] && (
        <>
          {premium && <GameLockSection app={app} gameId={gameId} locked={game.data.locked} />}
          <SupporterSection
            app={app}
            gameId={gameId}
            premium={premium}
            features={[
              'Game backups',
              'Printable character sheets',
              'The whole roll log',
              'More than 5 characters',
              'A password for the game',
            ]}
          />
        </>
      )}
    </Page>
  );
}
