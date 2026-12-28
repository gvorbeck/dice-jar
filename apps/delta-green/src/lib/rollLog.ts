import type { DocumentData, Timestamp } from 'firebase/firestore';
import type { Roll, RollDoc } from '@dice-jar/firebase';
import { asLoss, diceLabel, pad2, testText, type RollEntry } from '@/rules/outcome';

// The log of this game keeps its older shape: the Discord bot writes it too, and firestore.rules check it.

/** A test as the log stores it. `data` is the `log` of the Result: chance, penalty and outcome. */
export const toEntry = ({ characterId, characterName, label, total }: Roll, data: DocumentData = {}) => ({
  agentId: characterId,
  agentName: characterName,
  label: label.slice(0, 120), // the cap of the rules
  roll: total,
  ...data,
});

/** A stored line as the shared log shows it: a d% test, or plain dice, HP or SAN lost from the Discord bot. */
export function readRoll(id: string, data: DocumentData): RollDoc {
  const r = data as RollEntry & { agentId: string; createdAt: number | Timestamp };
  const createdAt = typeof r.createdAt === 'number' ? r.createdAt : r.createdAt.toMillis();
  const base = { id, createdAt, characterId: r.agentId, characterName: r.agentName, total: r.roll };
  if (!r.kind) return { ...base, label: testText(r.label, r.chance, r.penalty), detail: `${pad2(r.roll)} ${r.outcome.toUpperCase()}` };
  if (r.kind === 'dice') return { ...base, label: diceLabel(r.label, r.dice, r.mod), detail: String(r.roll) };
  const l = asLoss(r);
  return {
    ...base,
    total: l.roll,
    label: `${l.stat} loss ${diceLabel(l.label, l.dice, l.mod)}${l.cause ? ` (${l.cause})` : ''}`,
    detail: [`${l.roll}: ${l.stat} ${l.from} → ${l.to}`, ...l.notes].join('. '),
  };
}
