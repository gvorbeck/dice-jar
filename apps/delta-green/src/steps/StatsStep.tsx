import { Button, NumField, Choice, RadioGroup, Select } from '@dice-jar/browser';
import { useState } from 'react';
import { STATS, STAT_NAMES, STAT_SETS, POINT_BUY_TOTAL, type Stat } from '@/rules/data/creation';
import { featureOf, roll4d6dl, sum } from '@/rules';
import { okWarn } from '@/rules/outcome';
import { DerivedTable } from './DerivedTable';
import { Rule, Label, type StepProps } from '@/ui';

const STAT_OPTIONS = STATS.map((s) => ({ value: s, label: s }));

export function StatsStep({ c, up }: StepProps) {
  const total = sum(STATS.map((s) => c.stats[s]));
  // Scores from before the last roll, so a re-roll can be undone; cleared by any other edit.
  const [before, setBefore] = useState<typeof c.stats | null>(null);
  const [swapped, setSwapped] = useState('');
  const [from, setFrom] = useState<Stat | ''>('');
  const [to, setTo] = useState<Stat | ''>('');
  const ready = from !== '' && to !== '' && from !== to;
  /** Any edit but a roll ends the chance to undo the roll. */
  const edit: typeof up = (fn) => {
    setBefore(null);
    setSwapped('');
    up(fn);
  };
  const handleSwap = () => {
    if (ready) swap(from, to);
  };
  const swap = (a: Stat, b: Stat) => {
    edit((d) => {
      [d.stats[a], d.stats[b]] = [d.stats[b], d.stats[a]];
    });
    // With the new scores, so that the same swap made again is read again.
    setSwapped(`${a} and ${b} swapped: ${a} ${c.stats[b]}, ${b} ${c.stats[a]}.`);
  };
  const handleRerollStats = () => {
    setSwapped('');
    setBefore((b) => b ?? { ...c.stats });
    up((d) => {
      STATS.forEach((s) => {
        d.stats[s] = roll4d6dl();
      });
    });
  };
  return (
    <>
      <p className="dim">
        Handbook p. 14 — roll 4D6 and drop the lowest six times, divide 72 points, or use an assignable set. Test = stat × 5.
      </p>
      <Rule />
      <RadioGroup
        value={c.statMethod}
        onChange={(v) =>
          edit((d) => {
            d.statMethod = v as typeof c.statMethod;
          })
        }
      >
        <Label className="lbl">Method</Label>
        <Choice value="roll">Roll 4D6, drop lowest</Choice>
        <Choice value="points">Divide {POINT_BUY_TOTAL} points</Choice>
        <Choice value="set">Assignable set</Choice>
      </RadioGroup>
      <div className="row my-m">
        {c.statMethod === 'roll' && (
          <>
            <Button onPress={handleRerollStats}>Roll six scores</Button>
            {before && (
              <Button
                onPress={() =>
                  edit((d) => {
                    Object.assign(d.stats, before);
                  })
                }
              >
                Undo roll
              </Button>
            )}
          </>
        )}
        {c.statMethod === 'set' &&
          STAT_SETS.map((s) => (
            <Button
              key={s.id}
              onPress={() =>
                edit((d) => {
                  d.statSet = s.id;
                  STATS.forEach((st, i) => {
                    d.stats[st] = s.values[i]!;
                  });
                })
              }
            >
              {s.name} ({s.values.join('/')}){c.statSet === s.id ? ' ◂' : ''}
            </Button>
          ))}
        <span className="sr-only" role="status">
          {swapped || (before ? 'Scores rolled. Undo roll is available.' : '')}
        </span>
        {c.statMethod === 'points' && (
          <span {...okWarn(total === POINT_BUY_TOTAL)}>
            Total {total} / {POINT_BUY_TOTAL}
          </span>
        )}
      </div>
      <div className="row mb-m">
        <Select<Stat> visible label="Swap" value={from} placeholder="Stat…" onChange={setFrom} options={STAT_OPTIONS} />
        <Select<Stat> visible label="With" value={to} placeholder="Stat…" onChange={setTo} options={STAT_OPTIONS} />
        <Button onPress={handleSwap} disabled={!ready}>
          Swap scores
        </Button>
      </div>
      <div className="grid">
        {STATS.map((s) => {
          const f = featureOf(s, c.stats[s]);
          return (
            <div key={s}>
              <NumField
                min={3}
                max={18}
                label={`${s} — ${STAT_NAMES[s]}`}
                value={c.stats[s]}
                onChange={(v) =>
                  edit((d) => {
                    d.stats[s] = v;
                  })
                }
              />
              <span className="dim">
                Test {c.stats[s] * 5}%{f ? ` · ${f}` : ''}
              </span>
              {before && before[s] !== c.stats[s] && <span className="was"> · was {before[s]}</span>}
            </div>
          );
        })}
      </div>
      {c.statMethod === 'set' && (
        <p className="dim mt-s">Use “Swap scores” to move a score to another stat. The set must keep the same values.</p>
      )}
      <Rule />
      <h3>Derived attributes</h3>
      <DerivedTable c={c} />
    </>
  );
}
