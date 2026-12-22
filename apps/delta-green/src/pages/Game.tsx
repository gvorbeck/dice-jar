import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { asLoss, pad2, diceLabel, lowHp, testText, wpNote } from '@/rules/outcome';
import { UNNAMED } from '@/model/names';
import {
  CopyButton,
  downloadJson,
  ErrorNote,
  Hint,
  Loading,
  rememberId,
  rollTime,
  useFocusAfterRemoval,
  useRun,
  useSlow,
  SubList,
  Button,
  GameBackup,
} from '@dice-jar/browser';
import {
  addCharacters,
  createGame,
  deleteAgent,
  exportGame,
  useAgents,
  type AgentCard,
  useGame,
  useHeldSan,
  useRolls,
  type RollDoc,
} from '@/lib/games';
import { gameUrl, isOpenableId, MIN_GAME_ID, withRandomEnding } from '@dice-jar/game-id';
import { agentUrl } from '@/lib/urls';
import { forgetSavedAgent, hasSavedAgent, RECENT_GAMES } from '@/lib/gameId';
import { ScrollRegion } from '@/ui/ScrollRegion';
import { Win } from '@/ui/Win';
import { DiscordPanel } from '@/DiscordPanel';
import GmScreen from '@/GmScreen';
import { Notice, Page } from './Page';
import { LineForm, OutcomeText } from '@/ui/bits';

// Lazy: the dialog brings in react-aria, which this page otherwise doesn't load. Delete loads it through run() first, so a failed load shows an inline error instead of crashing the page.
const ConfirmDialog = lazy(() => import('@dice-jar/browser').then((m) => ({ default: m.ConfirmDialog })));
// Lazy too: it needs the rules to read each sheet.
const HandlerPanels = lazy(() => import('@/HandlerPanels'));

/** Test, Roll and Result cells: a d% test, plain dice from Discord ("2D6+1 (4+4+1) → 9"), or HP/SAN lost ("HP 11 → 4"). */
function EntryCells({ r }: { r: RollDoc }) {
  if (!r.kind)
    return (
      <>
        <td>{testText(r.label, r.chance, r.penalty)}</td>
        <td className="num">
          <b>{pad2(r.roll)}</b>
        </td>
        <td>
          <OutcomeText o={r.outcome} />
        </td>
      </>
    );
  const dice = diceLabel(r.label, r.dice, r.mod);
  if (r.kind === 'dice')
    return (
      <>
        <td>{dice}</td>
        <td className="num">
          <b>{r.roll}</b>
        </td>
        <td className="dim">DICE</td>
      </>
    );
  const l = asLoss(r);
  return (
    <>
      <td>
        {l.stat} loss {dice}
        {l.cause && ` (${l.cause})`}
      </td>
      <td className="num">
        <b>{l.roll}</b>
      </td>
      <td className="warn">
        {l.stat} {l.from} → {l.to}
        {l.notes.map((n, i) => (
          <small key={i}>
            <br />
            {n}
          </small>
        ))}
      </td>
    </>
  );
}

const FAILED = 'Something went wrong. Check your connection and try again.';

export default function Game() {
  const { gameId = '' } = useParams();
  const nav = useNavigate();
  const game = useGame(gameId);
  const agents = useAgents(gameId);
  const rolls = useRolls(gameId);
  const held = useHeldSan(gameId);
  const slow = useSlow(gameId);
  const { busy, err, run } = useRun(FAILED);
  const box = useRun(FAILED); // its own error, shown in the backup box beside the buttons
  const [doomed, setDoomed] = useState<AgentCard | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [advancing, setAdvancing] = useState<AgentCard[] | null>(null); // the agents the confirm dialog will advance
  const [notice, setNotice] = useState('');
  const { target: newAgent, removing } = useFocusAfterRemoval(agents.data);
  const cards = agents.data;
  const has = (id: string) => !agents.data || agents.data.some((a) => a.id === id);
  const link = location.origin + gameUrl(gameId); // no query or hash the visitor arrived with
  useEffect(() => {
    if (game.data) rememberId(RECENT_GAMES, gameId);
  }, [game.data, gameId]);

  // Not awaited: the write only settles once the server acknowledges it, which never happens offline. The list updates from the local cache.
  const remove = (a: AgentCard) => {
    removing(a.id);
    setDeleteFailed(false);
    deleteAgent(gameId, a.id).catch(() => setDeleteFailed(true));
  };

  const advance = (list: AgentCard[]) =>
    run(async () => {
      const [{ advanceAll }, { gainsText }] = await Promise.all([import('@/lib/agents'), import('@/model/live')]);
      setAdded('');
      const { gains, failed } = await advanceAll(
        gameId,
        list.map((a) => a.id),
      );
      const lines = list.flatMap((a) => {
        const g = gains[a.id];
        return g?.length ? [`${a.label}: ${gainsText(g)}`] : [];
      });
      const missed = list.filter((a) => failed.includes(a.id)).map((a) => a.label);
      setNotice(
        [
          lines.length
            ? `Skills advanced (p. 28). ${lines.join('; ')}.`
            : !missed.length && 'No agent had checked skills that could advance.',
          missed.length && `Could not save ${missed.join(', ')}. Check your connection and press again.`,
        ]
          .filter(Boolean)
          .join(' '),
      );
    });

  // The sheet model is loaded on demand so this page stays small.
  const addAgent = (fromSaved: boolean) =>
    run(async () => {
      const [{ createAgent }, { loadCharacter }] = await Promise.all([import('@/lib/agents'), import('@/lib/savedAgent')]);
      const id = createAgent(gameId, fromSaved ? loadCharacter() : undefined);
      if (fromSaved) forgetSavedAgent();
      nav(agentUrl(gameId, id));
    });

  const [bad, setBad] = useState('');
  const [sheet, setSheet] = useState('');
  const [added, setAdded] = useState(''); // said in the backup box, where the press happened
  const [sheetPresses, setSheetPresses] = useState(0); // clears the backup box's own messages
  // A standalone sheet's link (the old /#sheet=… kind) becomes an Agent here, live play included.
  const addSheet = () =>
    box.run(async () => {
      setBad('');
      setAdded('');
      setNotice('');
      setSheetPresses((n) => n + 1);
      const [{ createAgent }, { decodeSheet }] = await Promise.all([import('@/lib/agents'), import('@/model/live')]);
      const t = sheet.trim();
      const s = decodeSheet(t.slice(Math.max(0, t.indexOf('#sheet='))));
      if (!s) return setBad('That is not a sheet link.');
      createAgent(gameId, s.c, s.l);
      setSheet('');
      setAdded('Added the sheet as a new agent.');
    });

  if (game.error)
    return (
      <Notice page={gameId} title="CANNOT REACH GAME">
        <p className="warn">Could not load game {gameId}. Check your connection and reload.</p>
      </Notice>
    );
  if (game.data === undefined)
    return (
      <Page title={gameId}>
        <Loading what="game" lines={[28, 40, 18]} />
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
      <Notice page={gameId} title="NO SUCH GAME">
        <p>
          No game has the ID <b>{gameId}</b>.
        </p>
        <div className="row">
          <Button onPress={create} disabled={busy || !valid}>
            Create game {gameId}
          </Button>
          <Link className="btn" to="/">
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

  const handleStart = () => {
    setBad('');
    setAdded('');
    setNotice('');
    box.clear();
  };
  const loadReader = async () => {
    const { readImport } = await import('@/lib/agents');
    return (raw: unknown) => readImport(raw, gameId);
  };
  return (
    <Page title={gameId}>
      <Win title={`GAME // ${gameId.toUpperCase()}`}>
        <p className="dim">Anyone with this link can see the game, and change or delete its agents. Share it only with your table.</p>
        <div className="row">
          <code className="link">{link}</code>
          <CopyButton text={() => link} label="Copy game link" />
        </div>
        <h3>Agents</h3>
        <SubList sub={agents} error="Could not load agents. Reload to retry." empty="No agents yet.">
          {(list) => (
            <ul className="agents">
              {list.map((a) => (
                <li key={a.id}>
                  <div className="agents__info">
                    <Link to={agentUrl(gameId, a.id)}>{a.label === UNNAMED ? <span className="redact">{UNNAMED}</span> : a.label}</Link>
                    <span className="dim">{[a.codename && a.name, a.profession].filter(Boolean).join(' · ') || 'Not started'}</span>
                    {a.vitals ? (
                      <span>
                        <span data-warn={lowHp(a.vitals.hp) || undefined}>HP {a.vitals.hp}</span> ·{' '}
                        <span data-warn={wpNote(a.vitals.wp) ? true : undefined}>
                          WP {a.vitals.wp}
                          {wpNote(a.vitals.wp) && ` (${wpNote(a.vitals.wp)})`}
                        </span>{' '}
                        · SAN {a.vitals.san}
                      </span>
                    ) : (
                      <span className="dim">Creation incomplete</span>
                    )}
                  </div>
                  <Button
                    className="btn--danger"
                    onPress={() =>
                      run(async () => {
                        await import('@/ui');
                        setDoomed(a);
                      })
                    }
                    disabled={busy}
                    aria-label={`Delete ${a.label}`}
                  >
                    Delete
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </SubList>
        <div className="row">
          <Button ref={newAgent} className="btn--primary" onPress={() => addAgent(false)} disabled={busy}>
            New agent
          </Button>
          {hasSavedAgent() && (
            <Button onPress={() => addAgent(true)} disabled={busy}>
              Add the agent saved in this browser
            </Button>
          )}
          {!!cards?.length && (
            <Button
              onPress={() =>
                run(async () => {
                  await import('@/ui');
                  setNotice('');
                  setAdvancing(cards);
                })
              }
              disabled={busy}
            >
              End session: advance all checked skills
            </Button>
          )}
        </div>
        <p role="status">{notice}</p>
        <ErrorNote>{err}</ErrorNote>
        <ErrorNote>{deleteFailed && 'Could not delete the agent. Check your connection and try again.'}</ErrorNote>
        {doomed && (
          <Suspense>
            <ConfirmDialog
              open
              title="Delete this agent?"
              confirm="Delete"
              onClose={() => setDoomed(null)}
              onConfirm={() => remove(doomed)}
            >
              Delete {doomed.label} for everyone in this game? This cannot be undone. Their past rolls stay in the log.
            </ConfirmDialog>
          </Suspense>
        )}
        {advancing && (
          <Suspense>
            <ConfirmDialog
              open
              title="End the session?"
              confirm="Advance all"
              onClose={() => setAdvancing(null)}
              onConfirm={() => advance(advancing)}
            >
              Every agent in this game gains 1D4 in each checked skill, and the checks are cleared (p. 28). This cannot be undone.
            </ConfirmDialog>
          </Suspense>
        )}
      </Win>

      <Win title="ROLL LOG" right="latest 50">
        <SubList
          sub={rolls}
          error="Could not load the roll log. Reload to retry."
          empty="No rolls yet. Rolls made on an agent's live sheet appear here for everyone."
        >
          {(list) => (
            <ScrollRegion label="Roll log (scrolls)">
              <table>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Agent</th>
                    <th>Test</th>
                    <th className="num">Roll</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td className="dim">{rollTime(r.createdAt)}</td>
                      <td>
                        {!r.agentId ? (
                          r.agentName
                        ) : has(r.agentId) ? (
                          <Link to={agentUrl(gameId, r.agentId)}>{r.agentName}</Link>
                        ) : (
                          <span title="Deleted">
                            {r.agentName}
                            <span className="sr-only"> (deleted)</span>
                          </span>
                        )}
                      </td>
                      <EntryCells r={r} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          )}
        </SubList>
      </Win>

      {/* Only once some agent has a live sheet: before that the boxes are empty and their rules code need not load. */}
      {cards?.some((a) => a.vitals) && (
        <Suspense>
          <HandlerPanels gameId={gameId} agents={cards} held={held.data} />
        </Suspense>
      )}

      <GmScreen />
      <DiscordPanel gameId={gameId} />
      <Win title="BACKUP AND IMPORT" collapsible>
        <GameBackup
          download={async () => downloadJson(`${gameId}.dg-game.json`, await exportGame(gameId))}
          // A game backup, an exported Agent or a Green Agent file. The sheet model loads on demand, so this page stays small.
          load={loadReader}
          add={(list) => addCharacters(gameId, list)}
          noun={['agent', 'agents']}
          fileLabel="Agent or backup file"
          onStart={handleStart}
          busy={box.busy}
          resetOn={sheetPresses}
        >
          <LineForm url label="Sheet link" value={sheet} onChange={setSheet} onSubmit={addSheet}>
            <Button type="submit" disabled={box.busy || !sheet.trim()}>
              Add sheet
            </Button>
          </LineForm>
          <Hint>
            A file is a backup of this or another game, or one Agent exported from the Review step. Backups keep every Agent; the roll log
            is saved in the file but not restored. An Agent the game already has is not added again.
          </Hint>
          <p role="status">{added}</p>
          <ErrorNote>{bad}</ErrorNote>
          <ErrorNote>{box.err}</ErrorNote>
        </GameBackup>
      </Win>
    </Page>
  );
}
