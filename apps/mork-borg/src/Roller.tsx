import { useState } from 'react';
import { rollNotation } from '@dice-jar/dice';
import { MAX_TOTAL, type Character } from '@/model/character';
import { ABILITIES, ABILITY_NAMES, DEFAULT_DR, DRS, KIND_ABILITY, KIND_NAMES, signed, testDr, type Ability, type RollKind } from '@/rules';
import { Select, ErrorNote, Button } from '@dice-jar/browser';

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
  const { dr, why } = testDr(c, kind, ability, base);
  const free = () => {
    const r = rollNotation(dice);
    setBad(r.ok ? (Math.abs(r.outcome.total) > MAX_TOTAL ? 'That total is too large to log.' : '') : r.error);
    if (r.ok && Math.abs(r.outcome.total) <= MAX_TOTAL)
      onDice(r.outcome.notation, `${r.outcome.breakdown} = ${r.outcome.total}`, r.outcome.total);
  };

  return (
    <div className="roller">
      <div className="row">
        <Select visible label="Roll type" value={kind} onChange={(v) => setKind(v as RollKind)}>
          {Object.entries(KIND_NAMES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        {kind === 'test' && (
          <Select visible label="Ability" value={picked} onChange={(v) => setPicked(v as Ability)}>
            {ABILITIES.map((a) => (
              <option key={a} value={a}>
                {ABILITY_NAMES[a]} {signed(c.abilities[a])}
              </option>
            ))}
          </Select>
        )}
        <Select visible label="Difficulty" value={base} onChange={(v) => setBase(Number(v))}>
          {DRS.map((x) => (
            <option key={x.dr} value={x.dr}>
              DR{x.dr}: {x.label}
            </option>
          ))}
        </Select>
        <Button variant={kind === 'test' ? 'slab' : 'signal'} onPress={() => onTest(kind, ability, base)}>
          Roll d20
        </Button>
      </div>
      <p className="small">
        <b>DR{dr}</b>
        {why && ` = ${why}`}
      </p>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          free();
        }}
      >
        <label className="field">
          <span className="micro-label">Dice</span>
          <input value={dice} onChange={(e) => setDice(e.target.value)} autoComplete="off" spellCheck={false} />
        </label>
        <button className="btn" data-variant="ghost">
          Roll dice
        </button>
      </form>
      <ErrorNote>{bad}</ErrorNote>
    </div>
  );
}
