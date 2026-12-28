import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '@dice-jar/browser';
import { useRecords } from '@dice-jar/app';
import { characterUrl } from '@dice-jar/game-id';
import { useHeldSan, type HeldSan } from '@/lib/games';
import { adaptNote, bondScoreOf, capsOf, conditionsOf, effStat, sheetOf, topSkills } from '@/model/live';
import { agentLabel } from '@/model/names';
import { activeBonds } from '@/rules';
import { bpNote, hpNote, pad2 } from '@/rules/outcome';
import { Box, type BoxRow } from './Box';

/** A row with a note under it when `note` is set. The whole row then needs attention. */
const noted = (key: string, left: ReactNode, right: string, note: string): BoxRow => ({
  key,
  left,
  right,
  warn: !!note,
  lines: note ? [{ left: note, warn: true }] : [],
});

function Boxes({ gameId = '', held = {} }: { gameId?: string; held?: Record<string, HeldSan> | undefined }) {
  // An Agent in creation has no sheet yet, and a damaged one does not parse. Both are left out.
  const sheets = (useRecords('c') ?? []).flatMap(({ id, data }) => {
    const s = sheetOf(data['character'], data['live']);
    if (!s) return [];
    const name = agentLabel(data['codename'], data['name']);
    return [{ ...s, id, name, dex: effStat(s.c, s.l, 'DEX'), link: <Link to={characterUrl(gameId, id)}>{name}</Link> }];
  });
  if (!sheets.length) return <EmptyState>No agent has a live sheet yet.</EmptyState>;
  const conditions = sheets.map((s) => ({ s, ...conditionsOf(s.l) })).filter((x) => x.lines.length);

  return (
    <div className="boxes">
      {/* Combat counts down by DEX as played (injury and temporary loss applied), highest first (p. 50). Ties keep creation order; the Handler breaks them. */}
      <Box
        title="Initiative"
        page="p. 50"
        rows={[...sheets].sort((a, b) => b.dex - a.dex).map((s) => ({ key: s.id, left: s.link, right: `DEX ${pad2(s.dex)}` }))}
      />
      <Box
        title="Health"
        page="p. 55"
        rows={sheets.map((s) => {
          const max = capsOf(s.c, s.l).hp;
          return noted(s.id, s.link, `HP ${pad2(s.l.hp)}/${pad2(max)}`, hpNote(s.l.hp, max));
        })}
      />
      {/* Adaptation sits here because a third loss of one kind adapts the Agent (p. 74). */}
      <Box
        title="Sanity"
        page="pp. 64, 68, 74"
        rows={sheets.map((s) => {
          const h = held[s.id];
          const notes = [bpNote(s.l.san, s.l.bp), h && `${h.amount} SAN loss (${h.kind}) waits on a Discord choice`];
          const r = noted(s.id, s.link, `SAN ${pad2(s.l.san)} / BP ${pad2(s.l.bp)}`, notes.filter(Boolean).join(' · '));
          const adapt = adaptNote(s.l);
          return adapt ? { ...r, lines: [...(r.lines ?? []), { left: adapt }] } : r;
        })}
      />
      {/* Only agents with something to report, so the one that needs attention stands out. */}
      <Box
        title="Conditions"
        page="pp. 47, 55"
        rows={
          conditions.length
            ? conditions.map(({ s, penalty, lines }) => ({
                key: s.id,
                left: s.link,
                right: penalty ? `−${penalty}% to tests` : undefined,
                warn: true,
                lines: lines.map((left) => ({ left, warn: true })),
              }))
            : [{ key: 'none', left: 'No penalties or stat changes.' }]
        }
      />
      <Box
        title="Bonds and disorders"
        page="pp. 36, 69"
        rows={sheets.map((s) => ({
          key: s.id,
          left: s.link,
          lines: [
            ...activeBonds(s.c).map((b) => ({ left: b.name, right: pad2(bondScoreOf(s.c, s.l, b.i)) })),
            ...s.l.disorders.map((d) => ({ left: d, warn: true })),
          ],
        }))}
      />
      <Box
        title="Top skills"
        page="p. 28"
        scroll
        rows={topSkills(sheets).map((t) => ({
          key: t.key,
          left: t.key,
          right: `${pad2(t.total)}%`,
          lines: [{ left: t.names.join(', ') }],
        }))}
      />
    </div>
  );
}

const WithHeld = ({ gameId }: { gameId: string }) => <Boxes gameId={gameId} held={useHeldSan(gameId).data} />;

/** The Agents of the table at a glance. The test page has no game, so it shows no loss that Discord holds. */
export default function HandlerPanels() {
  const { gameId } = useParams();
  return gameId ? <WithHeld gameId={gameId} /> : <Boxes />;
}
