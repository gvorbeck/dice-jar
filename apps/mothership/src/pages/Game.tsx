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
  Select,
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
  deleteShip,
  shipUrl,
  useCharacters,
  useGame,
  useRolls,
  useShips,
  type CharacterCard,
  type ShipCard,
} from '@/lib/games';
import { pad } from '@dice-jar/pad';
import { characterUrl, gameUrl, isOpenableId, MIN_GAME_ID, withRandomEnding } from '@dice-jar/game-id';
import { RECENT_GAMES } from '@/lib/gameId';
import { classById } from '@/rules/data/classes';
import { BOOK_SHIPS } from '@/rules/data/ships';
import { designation } from '@/rules/ships';
import { LogText, Panel } from '@/ui/bits';
import { Monitor } from '@/ui/Monitor';
import { crewStatus, Notice, Page } from './Page';

// Lazy: the dialog brings in react-aria, which this page otherwise doesn't load. Delete loads it through run() first, so a failed load shows an inline error instead of crashing the page.
const ConfirmDialog = lazy(() => import('@dice-jar/browser').then((m) => ({ default: m.ConfirmDialog })));

const FAILED = 'Something went wrong. Check your connection and try again.';

// A blank manifest for a ship of the table's own making, or a stat block from the Shipbreaker's Toolkit (pp. 10-26).
const SHIP_OPTIONS = [
  { value: 'custom', label: 'Custom ship (blank manifest)' },
  ...BOOK_SHIPS.map((b, i) => ({ value: String(i), label: `${b.type} (${b.make} ${b.model})` })),
];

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
  const ships = useShips(gameId);
  const [doomed, setDoomed] = useState<{ kind: 'character'; card: CharacterCard } | { kind: 'ship'; card: ShipCard } | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [pick, setPick] = useState('custom');
  const { target: newCharacter, removing } = useFocusAfterRemoval(characters.data);
  const { target: newShip, removing: removingShip } = useFocusAfterRemoval(ships.data);
  // A roll names the character or ship that made it: a link while it is listed, marked deleted once both lists are in without it.
  const linkTo = (id: string) =>
    ships.data?.some((x) => x.id === id)
      ? shipUrl(gameId, id)
      : characters.data?.some((c) => c.id === id)
        ? characterUrl(gameId, id)
        : undefined;
  const link = location.origin + gameUrl(gameId); // no query or hash the visitor arrived with
  useEffect(() => {
    if (game.data) rememberId(RECENT_GAMES, gameId);
  }, [game.data, gameId]);

  // Not awaited: the write only settles once the server acknowledges it, which never happens offline. The list updates from the local cache.
  const remove = (d: NonNullable<typeof doomed>) => {
    (d.kind === 'ship' ? removingShip : removing)(d.card.id);
    setDeleteFailed(false);
    (d.kind === 'ship' ? deleteShip : deleteCharacter)(gameId, d.card.id).catch(() => setDeleteFailed(true));
  };
  const confirmDelete = (d: NonNullable<typeof doomed>) =>
    run(async () => {
      await import('@/ui');
      setDoomed(d);
    });
  const showOlder = () => older.run(history.more);
  // The sheet model is loaded on demand so this page stays small.
  const add = () =>
    run(async () => {
      const { createCharacter } = await import('@/lib/characters');
      nav(characterUrl(gameId, createCharacter(gameId)));
    });
  const addShip = () =>
    run(async () => {
      const [{ createShip }, { fromBook, newShip }] = await Promise.all([import('@/lib/ships'), import('@/model/ship')]);
      const book = BOOK_SHIPS[Number(pick)];
      nav(shipUrl(gameId, createShip(gameId, book ? fromBook(book) : newShip())));
    });

  if (isLocked(game.error))
    return (
      <Notice page={gameId} title="LOCKED CREW">
        <LockedGame app={app} gameId={gameId} />
      </Notice>
    );
  if (game.error)
    return (
      <Notice page={gameId} title="NO SIGNAL">
        <p className="warn">Could not load crew {gameId}. Check your connection and reload.</p>
      </Notice>
    );
  if (game.data === undefined)
    return (
      <Page title={gameId}>
        <Loading what="crew" />
        <ErrorNote>{slow && 'Still trying to reach the crew. Check your connection.'}</ErrorNote>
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
      <Notice page={gameId} title="NO SUCH CREW">
        <p>
          No crew has the ID <b>{gameId}</b>.
        </p>
        <div className="row">
          <Button variant="primary" onPress={create} disabled={busy || !valid}>
            CREATE CREW {gameId}
          </Button>
          <Link className="btn" to="/">
            BACK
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
    <Page
      title={gameId}
      status={
        <>
          {crewStatus(gameId)}
          {import.meta.env['VITE_SUPPORTER'] && premium && (
            <span className="premium-mark" role="img" aria-label="Premium game" title="Premium game" />
          )}
        </>
      }
    >
      <div className="crew-head">
        <h1 className="crew-head__title">CREW VITALS</h1>
        <div className="row">
          <CopyButton text={() => link} label="COPY CREW LINK" />
          <Button ref={newCharacter} onPress={add} disabled={busy || full}>
            NEW CHARACTER
          </Button>
        </div>
      </div>
      {full && <Hint>{FREE_CHARACTERS_NOTE}</Hint>}
      <p className="dim">
        {game.data.locked
          ? 'Only players who typed the password can see the crew, and change or delete its characters. Send the link and the password to your table.'
          : 'Anyone with this link can see the crew, and change or delete its characters. Send it only to your table.'}
      </p>
      <ErrorNote>{err}</ErrorNote>
      <ErrorNote>{deleteFailed && 'Could not delete. Check your connection and try again.'}</ErrorNote>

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
                    <Monitor
                      stress={c.stress}
                      flat={dying}
                      android={c.className === 'android'}
                      tag={
                        <Link className="crew-card__name" to={characterUrl(gameId, c.id)}>
                          {c.name.trim() || 'UNNAMED'}
                        </Link>
                      }
                      mid={classById(c.className)?.name.toUpperCase() ?? 'NO CLASS'}
                      size="card"
                    >
                      <div className="crew-card__foot">
                        <span className="crew-card__line" data-alert={dying || undefined}>
                          {!c.healthMax ? 'NOT FINISHED' : dying ? 'DEATH SAVE' : `HEALTH ${c.health} · STRESS ${c.stress}`}
                        </span>
                        <Button
                          variant="link"
                          onPress={() => confirmDelete({ kind: 'character', card: c })}
                          disabled={busy}
                          aria-label={`Delete ${c.name.trim() || 'unnamed character'}`}
                        >
                          DELETE
                        </Button>
                      </div>
                    </Monitor>
                  </li>
                );
              })}
            </ul>
          )}
        </SubList>
      </section>

      <section aria-labelledby="ships" className="ships">
        <div className="crew-head">
          <h2 id="ships" className="crew-head__title">
            SHIPS
          </h2>
          <div className="row">
            <Select label="Ship to add" value={pick} options={SHIP_OPTIONS} onChange={setPick} />
            <Button ref={newShip} onPress={addShip} disabled={busy}>
              ADD SHIP
            </Button>
          </div>
        </div>
        <SubList sub={ships} error="Could not load ships. Reload to retry." empty="No ships yet.">
          {(list) => (
            <ul className="crew">
              {list.map((x) => (
                <li key={x.id} className="panel ship-card">
                  <div className="panel__body ship-card__body">
                    <Link className="ship-card__name" to={shipUrl(gameId, x.id)}>
                      {x.name.trim() || 'UNNAMED'}
                    </Link>
                    <span>
                      {x.type.trim().toUpperCase() || 'NO TYPE'} · {designation(x)}
                    </span>
                    <span className="ship-card__foot">
                      <span data-alert={x.megadamage > 0 || undefined}>MDMG {pad(x.megadamage, 2)}</span>
                      <Button
                        variant="link"
                        onPress={() => confirmDelete({ kind: 'ship', card: x })}
                        disabled={busy}
                        aria-label={`Delete ${x.name.trim() || 'unnamed ship'}`}
                      >
                        DELETE
                      </Button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SubList>
      </section>
      {doomed && (
        <Suspense>
          <ConfirmDialog
            title={`Delete this ${doomed.kind}?`}
            confirm="Delete"
            onClose={() => setDoomed(null)}
            onConfirm={() => remove(doomed)}
          >
            Delete {doomed.card.name.trim() || `this ${doomed.kind}`} for everyone in this crew? This cannot be undone.{' '}
            {doomed.kind === 'ship' ? 'Its' : 'Their'} past rolls stay in the log.
          </ConfirmDialog>
        </Suspense>
      )}

      <Panel title="TERMINAL" code="NEWEST FIRST" titleId="log">
        <SubList
          sub={rolls}
          error="Could not load the roll log. Reload to retry."
          empty="No rolls yet. Rolls made on a sheet appear here for everyone."
        >
          {() => (
            <>
              <ol className="log">
                {history.list.map((r) => {
                  const to = linkTo(r.characterId);
                  return (
                    <li key={r.id} className="log__line">
                      <span aria-hidden="true">&gt; </span>
                      <span className="dim">{rollTime(r.createdAt)}</span>{' '}
                      {to ? (
                        <Link to={to}>{r.characterName.trim() || 'UNNAMED'}</Link>
                      ) : (
                        <span>
                          {r.characterName.trim() || 'UNNAMED'}
                          {characters.data && ships.data && <span className="sr-only"> (deleted)</span>}
                        </span>
                      )}
                      {' · '}
                      <LogText text={r.detail} />
                    </li>
                  );
                })}
              </ol>
              {/* shortcut: only the browser holds a free game to the newest 50 rolls; the rules let anyone read the whole log (issue #135). */}
              {import.meta.env['VITE_SUPPORTER'] && premium && !history.done && (
                <Button onPress={showOlder} disabled={older.busy}>
                  Show older rolls
                </Button>
              )}
              <ErrorNote>{older.err}</ErrorNote>
            </>
          )}
        </SubList>
      </Panel>
      {/* shortcut: premium features are checked in the browser only, so a determined player can get around it; acceptable for a backup (issue #135). */}
      {/* shortcut: the backup holds characters only, not ships; add the ships collection to the file when a crew asks for it. */}
      {import.meta.env['VITE_SUPPORTER'] && premium && (
        <Panel title="BACKUP" titleId="backup">
          <GameBackup
            download={async () => downloadJson(`${gameId}.flatline.json`, await exportGame(gameId))}
            // The sheet model loads on demand, so the game page stays small.
            load={loadBackupReader}
            add={(list) => addCharacters(gameId, list)}
            noun={['character', 'characters']}
            fileLabel="Backup file"
          >
            <Hint>
              A backup holds every character and the roll log. Adding from a file skips a character the game already has. The roll log is
              not restored. Ships are not in the backup yet.
            </Hint>
          </GameBackup>
        </Panel>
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
