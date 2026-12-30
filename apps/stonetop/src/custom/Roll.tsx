import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, Counter, ErrorNote, useRun } from '@dice-jar/browser';
import { Picks, type SectionProps } from '@dice-jar/app';
import { netMode, type RollMode } from '@dice-jar/dice';
import { canBurnBrightly } from '@/lib/burnBrightly';
import { payBurn } from '@/lib/payBurn';
import { bandFor, remodeRoll, resolveRollStat, rollAction, type RollResult } from '@/lib/rollDice';
import type { MoveDefinition, MoveRoll } from '@/model';
import { Icon } from './Icon';
import type { Sheet } from '../character';
import { Said } from './Rules';

interface Rolled {
  id: string;
  on: MoveRoll;
  /** The value of the stat at the roll. The rest of `dice.mod` is the adjustment. */
  base: number;
  dice: RollResult;
  /** The third die, kept, so that a second look cannot get a better one. */
  spare: number | null;
  burned: boolean;
  debility: boolean;
}

/** What the player picked, apart from the disadvantage of a marked debility. */
const MODES = [
  { value: 'adv', label: <Short text="Adv">Advantage</Short> },
  { value: 'normal', label: <Short text="—">Normal</Short> },
  { value: 'dis', label: <Short text="Dis">Disadvantage</Short> },
] as const;
function Short({ text, children }: { text: string; children: string }) {
  return (
    <>
      <span aria-hidden="true">{text}</span>
      <Said>{children}</Said>
    </>
  );
}

const nameOf = ({ resource, stat }: MoveRoll) => `+${resource ?? stat}`;
const signed = (n: number) => (n < 0 ? `${n}` : `+${n}`);

/** The roll of a move: a button for each stat, (dis)advantage, an adjustment, and the dice that fell. */
export function Roll({
  record,
  act,
  move,
  rolls,
}: Pick<SectionProps<Sheet>, 'record' | 'act'> & { move: MoveDefinition; rolls: MoveRoll[] }) {
  const { gameId = '' } = useParams();
  const [adjust, setAdjust] = useState(0); // from gear or the GM, or the value of a resource that the sheet does not know
  const [chosen, setChosen] = useState<RollMode>('normal');
  const [rolled, setRolled] = useState<Rolled>();
  const { busy, err, run } = useRun('The XP was not paid. Try again.');
  /** Each reading of the same dice writes the same line of the log. */
  const show = (x: Rolled) => {
    setRolled(x);
    const { dice, dropped, mod, mode, total } = x.dice;
    const band = bandFor(total, x.on.bands)?.label ?? null;
    act({
      label: move.name,
      detail: `${dice.join(', ')} ${nameOf(x.on)} ${band ?? ''}`,
      total,
      tone: total >= 10 ? 'success' : total >= 7 ? 'partial' : 'failure',
      log: {
        id: x.id,
        stat: x.on.stat,
        ...(x.on.resource && { resource: x.on.resource }),
        dice,
        dropped,
        mod,
        mode,
        band,
        burned: x.burned,
      },
    });
  };
  const handleRoll = (on: MoveRoll) => {
    const { mod, debilityDisadvantage: debility } = resolveRollStat(on.stat, record.data);
    const next = rolls.length > 1 ? 'normal' : chosen; // another stat starts without (dis)advantage
    setChosen(next);
    const dice = rollAction(mod + adjust, netMode(next, debility ? 'dis' : 'normal'));
    show({ id: crypto.randomUUID(), on, base: mod, dice, spare: null, burned: false, debility });
  };
  const handleMode = (next: RollMode) => {
    setChosen(next);
    if (!rolled) return;
    const dice = remodeRoll(rolled.dice, netMode(next, rolled.debility ? 'dis' : 'normal'), rolled.spare);
    if (dice.mode === rolled.dice.mode) return;
    show({ ...rolled, dice, spare: dice.dice[2] ?? rolled.dice.dice[2] ?? rolled.spare });
  };
  // Burn Brightly (Book 1, p. 231). The server takes the XP first, and the page hears of it. A payment that fails gives no bonus.
  const handleBurn = async () => {
    if (!rolled || !(await run(() => payBurn(gameId, record.id, record.data.statXp)))) return;
    const { dice } = rolled;
    show({ ...rolled, dice: { ...dice, mod: dice.mod + 1, total: dice.total + 1 }, burned: true });
  };
  const debility = rolled ? rolled.debility : rolls.length === 1 && resolveRollStat(rolls[0]!.stat, record.data).debilityDisadvantage;
  return (
    <div className="roll">
      <div className="roll__controls">
        {rolls.map((on) => (
          <Button
            key={nameOf(on)}
            className="roll__go"
            icon={<Icon name="dice" size="small" />}
            aria-label={`Roll ${nameOf(on)}`}
            disabled={busy}
            onPress={() => handleRoll(on)}
          >
            {/* +0 would stand beside the +0 of the adjustment. */}
            {on.stat === 'nothing' && !on.resource ? undefined : nameOf(on)}
          </Button>
        ))}
        <fieldset className="roll__modes" disabled={busy}>
          <Picks label="Read the dice" value={chosen} options={MODES} onChange={handleMode} />
        </fieldset>
        {debility && (
          <small>
            {chosen === 'adv'
              ? 'Advantage cancels your debility.'
              : chosen === 'dis'
                ? 'Disadvantage doesn’t stack with your debility.'
                : 'Debility: disadvantage.'}
          </small>
        )}
        <Counter className="roll__adjust" label="Adjustment" value={adjust} min={-9} max={9} onChange={setAdjust} />
      </div>
      {rolled && <Fallen x={rolled} />}
      {rolled && !rolled.burned && canBurnBrightly(record.data) && (
        <Button className="roll__burn" disabled={busy} onPress={handleBurn}>
          Burn Brightly (−2 XP, +1)
        </Button>
      )}
      <ErrorNote>{err}</ErrorNote>
    </div>
  );
}

/** The dice, what they add up to, and what the move calls it. The page reads the result out, so a screen reader passes this copy. */
function Fallen({ x }: { x: Rolled }) {
  const { dice, dropped, mod, total } = x.dice;
  const more = mod - x.base;
  const stat = x.on.resource ? `${signed(mod)} ${x.on.resource}` : `${signed(x.base)} ${x.on.stat}${more ? ` ${signed(more)}` : ''}`;
  const band = bandFor(total, x.on.bands);
  return (
    <div className="roll__result" aria-hidden="true" key={x.id}>
      {dice.map((face, i) => (
        <span key={i} className="roll__die" data-dropped={dropped === i || undefined}>
          {face}
        </span>
      ))}
      <span>{x.on.stat === 'nothing' && !x.on.resource ? signed(mod) : stat}</span>
      <b className="roll__total">= {total}</b>
      {band && <strong className="roll__band">▸ {band.label}</strong>}
    </div>
  );
}
