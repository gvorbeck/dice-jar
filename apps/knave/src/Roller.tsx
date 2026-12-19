import { useState, type FormEvent } from 'react';
import { roll, rollNotation } from '@dice-jar/dice';
import { MAX_TOTAL, type Character } from '@/model/character';
import { ABILITIES, DEFAULT_DIFFICULTY, checkResult, checkTarget } from '@/rules';
import type { Ability } from '@/rules';
import { TableTitle } from '@/ui/bits';
import { Select, ErrorNote, Button, NumField } from '@dice-jar/browser';

type Kind = 'check' | 'attack';
const SIGNED = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);

/** Checks (pp. 6-7), attacks (p. 20) and free dice. `onRoll` logs to the game; what it returns is shown here too. */
export function Roller({ c, onRoll }: { c: Character; onRoll: (label: string, detail: string, total: number) => void }) {
  const [kind, setKind] = useState<Kind>('check');
  const [ability, setAbility] = useState<Ability | 'none'>('str');
  const [edge, setEdge] = useState(0);
  const [difficulty, setDifficulty] = useState(DEFAULT_DIFFICULTY);
  const [ac, setAc] = useState(12);
  const [dice, setDice] = useState('d6');
  const [bad, setBad] = useState('');
  const [said, setSaid] = useState('');

  const say = (label: string, detail: string, total: number) => {
    setSaid(`${label}: ${detail}`);
    onRoll(label, detail, total);
  };
  const check = () => {
    const d20 = roll('d20').total,
      score = ability === 'none' ? 0 : c.abilities[ability],
      attack = kind === 'attack',
      target = attack ? ac : checkTarget(difficulty);
    const r = checkResult(d20, score + edge, target, attack);
    const tag = ability === 'none' ? '' : ` (${ability.toUpperCase()})`;
    const detail = [
      `d20 ${d20}`,
      ability !== 'none' && `${SIGNED(score)} ${ability.toUpperCase()}`,
      edge !== 0 && `${SIGNED(edge)} ${edge > 0 ? 'advantage' : 'disadvantage'}`,
      `= ${r.total} against ${target}`,
    ]
      .filter(Boolean)
      .join(' ');
    say(attack ? `Attack${tag}` : `Check${tag}`, `${detail}: ${[r.hit ? 'success' : 'failure', ...r.notes].join(', ')}`, r.total);
  };
  const free = () => {
    const r = rollNotation(dice);
    setBad(r.ok ? (Math.abs(r.outcome.total) > MAX_TOTAL ? 'That total is too large to log.' : '') : r.error);
    if (r.ok && Math.abs(r.outcome.total) <= MAX_TOTAL)
      say(r.outcome.notation, `${r.outcome.breakdown} = ${r.outcome.total}`, r.outcome.total);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    free();
  };
  return (
    <section aria-labelledby="rolls" className="noprint">
      <TableTitle>
        <span id="rolls">ROLL</span>
      </TableTitle>
      <div className="row">
        <Select
          label="Roll type"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'check', label: 'Check' },
            { value: 'attack', label: 'Attack' },
          ]}
        />
        <Select
          label="Ability"
          value={ability}
          onChange={setAbility}
          options={[
            ...ABILITIES.map((a) => ({ value: a, label: `${a.toUpperCase()} ${c.abilities[a]}` })),
            { value: 'none' as const, label: 'No ability' },
          ]}
        />
        <Select
          label="Advantage"
          value={String(edge)}
          onChange={(v) => setEdge(Number(v))}
          options={[
            { value: '0', label: 'No advantage' },
            { value: '5', label: 'Advantage +5' },
            { value: '-5', label: 'Disadvantage −5' },
          ]}
        />
        {kind === 'check' ? (
          <NumField label="Difficulty (0-10)" value={difficulty} max={10} onChange={setDifficulty} />
        ) : (
          <NumField label="Target Armor Class" value={ac} max={30} onChange={setAc} />
        )}
        <Button className="btn--primary" onPress={check}>
          Roll d20
        </Button>
      </div>
      <form className="row" onSubmit={handleSubmit}>
        <label className="field">
          Dice
          <input value={dice} onChange={(e) => setDice(e.target.value)} autoComplete="off" spellCheck={false} />
        </label>
        <Button type="submit">Roll dice</Button>
      </form>
      <ErrorNote>{bad}</ErrorNote>
      <p role="status">{said}</p>
    </section>
  );
}
