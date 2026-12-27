import { bold, plain } from '../../../../packages/discord-bot/discord';
import { asLoss, pad2, diceLabel, testText, type RollEntry, type TestEntry } from '../../src/rules/outcome';

/** A roll-log entry as stored at games/{gameId}/rolls/{rollId} (see src/rules/outcome.ts for the kinds). */
export type Roll = RollEntry;

const OUTCOME: Record<string, string> = {
  'critical success': '**CRITICAL SUCCESS**',
  success: 'Success',
  failure: 'Failure',
  fumble: '**FUMBLE**',
};

/** Same facts as the game page's roll log: `**Agent Smith** · Firearms 45% (−20) → 23 · Success` */
export function formatRoll(r: Omit<TestEntry, 'kind'>): string {
  return `${bold(r.agentName, 'Unnamed agent')} · ${testText(plain(r.label), r.chance, r.penalty)} → ${pad2(r.roll)} · ${OUTCOME[r.outcome] ?? plain(r.outcome)}`;
}

/**
 * Any roll-log entry as a Discord line: a d% test (formatRoll), `**Drew Rook** · 2D6+1 (4+4+1) → **9**`,
 * `**Drew Rook** loses **7** HP · 1D10 · HP 11 → 4 · Stunned (p. 55)`, or
 * `**Drew Rook** loses **4** SAN (violence) · 0/1D6 · SAN 55 → 51 · Failed the SAN test (rolled 63 against 55%).`
 */
export function formatEntry(r: Roll): string {
  if (!r.kind) return formatRoll(r);
  // Notes can carry a player's Bond name, so they go through `plain` like every other typed text.
  const who = bold(r.agentName, 'Someone'),
    dice = diceLabel(plain(r.label), r.dice, r.mod); // the detail is only digits and signs
  if (r.kind === 'dice') return `${who} · ${dice} → **${r.roll}**`;
  const l = asLoss(r);
  const rolled = l.label === String(l.roll) ? '' : ` · ${dice}`; // a flat "7" would only repeat the amount
  return `${who} loses **${l.roll}** ${l.stat}${l.cause ? ` (${plain(l.cause)})` : ''}${rolled} · ${l.stat} ${l.from} → ${l.to}${l.notes.map((n) => ` · ${plain(n, 300)}`).join('')}`;
}
