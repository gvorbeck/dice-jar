import type { Result } from '@dice-jar/app';
import type { Result as Done } from '@/model/actions';
import type { Played } from '@/model/agent';
import { refreshSpent, sheetPenalty } from '@/model/live';
import { isSuccess, liveOutcome, rollD100, testOutcome, type Outcome } from '@/rules';
import { setTable, useTable } from './table';

const TONE = { 'critical success': 'crit', success: 'success', failure: 'failure', fumble: 'fumble' } as const satisfies Record<
  Outcome,
  string
>;

/** Rolls d% tests. It uses up distraction, and puts a fumble on the table. `flat`: Luck, with no penalties. */
export function useTest({ live }: Played) {
  const { distracted } = useTable();
  return (label: string, base: number, { wp = live.wp, flat = false } = {}) => {
    const roll = rollD100();
    const { chance, pen, outcome } = flat
      ? { chance: base, pen: 0, outcome: testOutcome(roll, base) }
      : liveOutcome(roll, base, wp, sheetPenalty(live) + (distracted ? 20 : 0));
    setTable({ fumble: outcome === 'fumble' ? label : '', ...(!flat && { distracted: false }) });
    const result: Result<Played> = {
      label,
      detail: `${chance}% ${outcome}`,
      total: roll,
      tone: TONE[outcome],
      log: { chance, penalty: pen, outcome },
    };
    return { ok: isSuccess(outcome), outcome, roll, chance, result };
  };
}

/** A play action, shown and applied. It is not a test, so it is not logged. */
export const did = (label: string, { live, notes }: Done): Result<Played> => ({
  label,
  detail: notes.join(' '),
  // The rules of this app return a whole `live`. This is the one place that writes it.
  change: (d) => void (d.live = refreshSpent(live)),
});
