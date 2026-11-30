import { useState } from 'react';
import { rollNotation } from '@dice-jar/dice';
import { MAX_TOTAL, type Character } from '@/model/character';
import {
  ABILITIES,
  ABILITY_NAMES,
  DEFAULT_DR,
  DRS,
  KIND_ABILITY,
  KIND_NAMES,
  carried,
  drChanges,
  signed,
  type Ability,
  type RollKind,
} from '@/rules';
import { Btn, Select } from '@/ui';
import { Alert } from '@/ui/bits';

export type OnRoll = (label: string, detail: string, total: number) => void;

/** The roll form: tests (p. 28), attacks and defence (p. 30) against a DR, and free dice. The sheet shows what came of it. */
export function Roller({
  c,
  onTest,
  onDice,
}: {
  c: Character;
  onTest: (kind: RollKind, ability: Ability, base: number) => void;
  onDice: OnRoll;
}) {
  const [kind, setKind] = useState<RollKind>('test');
  const [picked, setPicked] = useState<Ability>('str');
  const [base, setBase] = useState(DEFAULT_DR);
  const [dice, setDice] = useState('d6');
  const [bad, setBad] = useState('');

  const ability = kind === 'test' ? picked : KIND_ABILITY[kind];
  const changes = drChanges(kind, ability, { classId: c.classId, armor: c.armor, items: carried(c.items), str: c.abilities.str });
  const dr = base + changes.reduce((n, x) => n + x.n, 0);
  const free = () => {
    const r = rollNotation(dice);
    setBad(r.ok ? (Math.abs(r.outcome.total) > MAX_TOTAL ? 'That total is too large to log.' : '') : r.error);
    if (r.ok && Math.abs(r.outcome.total) <= MAX_TOTAL)
      onDice(r.outcome.notation, `${r.outcome.breakdown} = ${r.outcome.total}`, r.outcome.total);
  };

  return (
    <div className="roller">
      <div className="row">
        <Select label="Roll type" value={kind} onChange={(v) => setKind(v as RollKind)}>
          {Object.entries(KIND_NAMES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        {kind === 'test' && (
          <Select label="Ability" value={picked} onChange={(v) => setPicked(v as Ability)}>
            {ABILITIES.map((a) => (
              <option key={a} value={a}>
                {ABILITY_NAMES[a]} {signed(c.abilities[a])}
              </option>
            ))}
          </Select>
        )}
        <Select label="Difficulty" value={base} onChange={(v) => setBase(Number(v))}>
          {DRS.map((x) => (
            <option key={x.dr} value={x.dr}>
              DR{x.dr}: {x.label}
            </option>
          ))}
        </Select>
        <Btn variant={kind === 'test' ? 'slab' : 'signal'} onPress={() => onTest(kind, ability, base)}>
          Roll d20
        </Btn>
      </div>
      <p className="small">
        <b>DR{dr}</b>
        {changes.map((x) => ` ${x.n > 0 ? '+' : '−'}${Math.abs(x.n)} ${x.why}`).join(',')}
      </p>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          free();
        }}
      >
        <label className="cr-field">
          <span className="cr-label">Dice</span>
          <input value={dice} onChange={(e) => setDice(e.target.value)} autoComplete="off" spellCheck={false} />
        </label>
        <button className="cr-btn cr-btn--ghost">Roll dice</button>
      </form>
      <Alert>{bad}</Alert>
    </div>
  );
}
