import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Loading, useDebouncedSave, useDeleteIfLeftBlank, useLoad, useSaveState, useWriteStatus, type SaveState } from '@dice-jar/browser';
import { gameUrl } from '@dice-jar/game-id';
import { Link, useParams } from 'react-router-dom';
import { LockedGame, isLocked } from '@dice-jar/supporter';
import { app } from '@/lib/firebase';
import { Editor } from '@/Editor';
import { LiveSheet, type RemoteLive } from '@/LiveSheet';
import { LIVE_SETS, deleteAgentIfBlank, isBlankAgent, loadAgent, saveCharacter, saveLive, watchLive } from '@/lib/agents';
import { mergeRemote } from '@dice-jar/diff';
import { DamagedSheet } from '@dice-jar/firebase';
import { logRoll, useHeldSan } from '@/lib/games';
import { freshLive, reconcile, untouched, type Live } from '@/model/live';
import { blocking, validate } from '@/rules';
import type { Character } from '@/model/character';
import { agentLabel } from '@/model/names';
import { Notice, Page } from './Page';

type Loaded = { c: Character; live: Live | null };

export default function Agent() {
  const { gameId = '', agentId = '' } = useParams();
  const key = `${gameId}/${agentId}`;
  const s = useLoad(key, () => loadAgent(gameId, agentId));

  if (!s.error && s.data === undefined)
    return (
      <Page>
        <Loading what="agent" lines={[28, 40, 18]} />
      </Page>
    );
  if (isLocked(s.error))
    return (
      <Notice title="LOCKED GAME">
        <LockedGame app={app} gameId={gameId} ownerReset />
      </Notice>
    );
  if (s.error || !s.data) {
    return (
      <Notice title={s.error ? 'CANNOT OPEN AGENT' : 'NO SUCH AGENT'}>
        <p data-warn={s.error ? true : undefined}>
          {s.error instanceof DamagedSheet
            ? "This agent's saved data is damaged and can't be opened."
            : s.error
              ? 'This agent could not be loaded. Check your connection and reload.'
              : 'This game has no agent with that ID.'}
        </p>
        <div className="row">
          <Link className="btn" to={gameUrl(gameId)}>
            &lt; Game {gameId}
          </Link>
        </div>
      </Notice>
    );
  }
  return <AgentBody key={key} gameId={gameId} agentId={agentId} init={s.data} />;
}

/** One agent, loaded once. Local state is the source of truth while the page is open; changes are written back as they settle. */
function AgentBody({ gameId, agentId, init }: { gameId: string; agentId: string; init: Loaded }) {
  const [c, setC] = useState(init.c);
  // A complete agent always has a live sheet, including one saved before that was automatic, so it opens straight into it.
  const [live, setLive] = useState(() => init.live ?? (blocking(validate(init.c)).length === 0 ? freshLive(init.c) : null));
  const [mode, setMode] = useState<'edit' | 'live'>(live ? 'live' : 'edit');
  const { failed, track } = useWriteStatus('agent'); // a roll is never retried, so its warning stays until a later roll is logged
  const held = useHeldSan(gameId).data?.[agentId];
  const issues = validate(c);
  const complete = blocking(issues).length === 0;
  // The live sheet exists as soon as creation is complete, so the game page shows the agent's vitals without anyone pressing a button.
  const startLive = useEffectEvent(() => setLive(freshLive(c))); // reads `c` only at the moment creation becomes complete
  useEffect(() => {
    if (complete && !live) startLive();
  }, [complete, live]);
  // Until it has been played, the sheet follows the character: rolling better stats after the last step must not leave HP/SAN at the old values.
  const prevC = useRef(c);
  useEffect(() => {
    const prev = prevC.current;
    prevC.current = c;
    if (prev !== c) setLive((l) => l && (untouched(l, prev) ? freshLive(c) : reconcile(l, c)));
  }, [c]);
  // Changes someone else saves (Discord damage, a skill checked from Discord, another device) merge into the open sheet,
  // so this tab's next save can't write its stale copy over them. Leaves changed here as well keep this tab's value.
  const [remote, setRemote] = useState<RemoteLive | null>(null);
  // Each change is written once it has been still for a moment, and at once when the page hides or closes. What was loaded isn't written back.
  // The hook runs saves one after another and waits for each to resolve. Offline the server's answer can take any time, so waiting for it would
  // hold every later edit in memory, where closing the tab loses it. Like stonetop's editCharacter, a save resolves once queued; the answer is reported when it comes.
  // shortcut: a write the server refuses is reported but not retried by the hook (it counts as saved once queued); the next edit resends it through the diff.
  // As in useSheetEdits, a change still waiting for its save also counts as saving.
  const { saved: written, sent } = useSaveState(track);
  const queued = (kind: string, write: Promise<unknown>) => {
    sent(kind, write);
    return Promise.resolve();
  };
  const { onChange: saveC, isPending: cPending } = useDebouncedSave((v: Character) => queued('c', saveCharacter(gameId, agentId, v)), 600);
  const {
    onChange: saveL,
    noteRemoteValue,
    isPending: lPending,
  } = useDebouncedSave((v: Live | null) => (v ? queued('live', saveLive(gameId, agentId, v)) : Promise.resolve()), 600);
  // With no sheet of this tab's on the server yet, the remote one (Discord damage before or just after creation finished)
  // started from the fresh sheet; a sheet still being created takes it whole, so finishing creation can't reset it.
  useEffect(
    () =>
      watchLive(gameId, agentId, (r, known) => {
        noteRemoteValue(r); // the server moved on, so writing back what this tab last saved is a real change again
        const base = known ?? freshLive(prevC.current);
        const merge = (l: Live) => mergeRemote(base, l, r, LIVE_SETS);
        setLive((l) => (l ? merge(l) : r));
        setRemote({ merge });
      }),
    [gameId, agentId, noteRemoteValue],
  );
  useEffect(() => void (c !== init.c && saveC(c)), [c, init.c, saveC]);
  useEffect(() => void (live !== init.live && saveL(live)), [live, init.live, saveL]);
  const saved: SaveState = cPending || lPending ? 'saving' : written;
  useDeleteIfLeftBlank(
    c,
    (v) => isBlankAgent(v, live),
    () => deleteAgentIfBlank(gameId, agentId),
  );

  if (mode === 'live' && live) {
    // `init` is read once when the sheet mounts; later changes flow back through onChange.
    return (
      <LiveSheet
        c={c}
        init={live}
        game={{
          gameId,
          saved,
          failed,
          held,
          back: () => setMode('edit'),
          onChange: setLive,
          remote,
          onRoll: (r) => track('roll', logRoll(gameId, { ...r, agentId, agentName: agentLabel(c.details.codename, c.details.name) })),
        }}
      />
    );
  }
  const handleLive = () => {
    setLive((p) => p ?? freshLive(c));
    setMode('live');
  };
  return <Editor agentId={agentId} c={c} issues={issues} setC={setC} gameId={gameId} saved={saved} failed={failed} onLive={handleLive} />;
}
