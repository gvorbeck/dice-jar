import { useRef, useState, type FormEvent } from 'react';
import { Button, Field } from '@dice-jar/browser';
import { NOTATION_MAX_LENGTH, rollNotation, withDie, withModifier, type DiceRollOutcome } from '@dice-jar/dice';
import type { Result } from './types';

const SIDES = [4, 6, 8, 10, 12, 20, 100];
const KEEP = 6;

/**
 * Free dice: the player types them or presses the keys. `read` makes a result from a roll (`freeRoll`), and `act` shows and logs it.
 * It has no place and no look of its own. Each game gives it both.
 */
export function Dice({ read, act }: { read: (roll: DiceRollOutcome) => Result<unknown>; act: (result: Result<unknown>) => void }) {
  const [dice, setDice] = useState('');
  const [error, setError] = useState('');
  const [rolls, setRolls] = useState<(Result<unknown> & { n: number; dice: string })[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const change = (next: string) => {
    setDice(next);
    setError('');
  };
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const r = rollNotation(dice);
    if (!r.ok) {
      setError(r.error);
      return act({ label: 'Dice', detail: r.error });
    }
    const result = read(r.outcome);
    setError('');
    setRolls((old) => [{ ...result, n: (old[0]?.n ?? 0) + 1, dice: r.outcome.notation }, ...old].slice(0, KEEP));
    act(result);
  };
  const handleAgain = (again: string) => {
    change(again);
    input.current?.focus();
  };
  return (
    <form className="form dice" onSubmit={handleSubmit}>
      <Field
        inputRef={input}
        label="Dice"
        hint="For example 2d6+1, 4d6kh3"
        error={error}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        max={NOTATION_MAX_LENGTH}
        value={dice}
        onChange={change}
      />
      <div className="dice__keys" role="group" aria-label="Add a die">
        {SIDES.map((sides) => (
          <Button key={sides} className="dice__key" onPress={() => change(withDie(dice, sides))}>
            d{sides}
          </Button>
        ))}
      </div>
      <div className="dice__modifier" role="group" aria-label="Modifier">
        <Button className="dice__step" aria-label="Subtract 1" onPress={() => change(withModifier(dice, -1))}>
          −1
        </Button>
        <Button className="dice__step" aria-label="Add 1" onPress={() => change(withModifier(dice, 1))}>
          +1
        </Button>
        <Button className="dice__clear" onPress={() => handleAgain('')}>
          Clear
        </Button>
      </div>
      <Button type="submit" className="dice__roll">
        Roll dice
      </Button>
      {rolls.length > 0 && (
        <ol className="dice__rolls" aria-label="Your last rolls. Press one to use its dice again.">
          {rolls.map((r) => (
            <li key={r.n}>
              <button
                type="button"
                className="dice__last"

                onClick={() => handleAgain(r.dice)}
              >
                <span className="dice__label">{r.label}</span> <span className="dice__detail">{r.detail}</span>{' '}
                {r.total !== undefined && <b className="dice__total">{r.total}</b>}
              </button>
            </li>
          ))}
        </ol>
      )}
    </form>
  );
}
