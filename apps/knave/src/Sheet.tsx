import { useState } from 'react';
import { MAX_XP, type Character, MAX_PROSE } from '@/model/character';
import {
  ABILITIES,
  LEVELS,
  armorClass,
  levelFor,
  raisable,
  raiseCount,
  raiseScores,
  rerolledHp,
  rollPicks,
  slotCount,
  slotsUsed,
  type Ability,
} from '@/rules';
import { DetailFields, type Up } from '@/ui';
import { TableTitle } from '@/ui/bits';
import { Check, Counter, Hint, Button, Field, NumField, saveText, type SaveState } from '@dice-jar/browser';
import { AbilityScores } from './AbilityScores';
import { Inventory } from './Inventory';
import { Roller } from './Roller';

const COUNT_WORDS = ['no', 'one', 'two', 'three'];

/** A level raises three different scores and rerolls hit points (p. 6). XP is never reset. */
function LevelUp({ c, up }: { c: Character; up: Up }) {
  const [chosen, setChosen] = useState<Ability[]>([]);
  const open = raisable(c.abilities);
  // A score can reach 10 elsewhere while it is picked here.
  const picks = chosen.filter((a) => open.includes(a));
  const count = raiseCount(c.abilities);
  const go = (raised: Ability[]) => {
    up((d) => {
      d.level++;
      d.abilities = raiseScores(d.abilities, raised);
      d.hpMax = rerolledHp(d.level, d.hpMax);
    });
    setChosen([]);
  };
  return (
    <section aria-labelledby="level-up">
      <TableTitle>
        <span id="level-up">LEVEL UP</span>
      </TableTitle>
      <p>
        You have the XP for level {c.level + 1}.{' '}
        {count
          ? `Add 1 to ${count === 1 ? 'one ability' : `${COUNT_WORDS[count]} different abilities`} (10 is the most) and reroll`
          : 'Every ability is already 10, so just reroll'}{' '}
        your hit points with {c.level + 1}d6 (a total not above your last maximum adds 1 to it instead).
      </p>
      {ABILITIES.map((a) => (
        <Check
          key={a}
          selected={picks.includes(a)}
          disabled={!open.includes(a)}
          onChange={(on) => setChosen(on ? (picks.length < count ? [...picks, a] : picks) : picks.filter((x) => x !== a))}
        >
          {a.toUpperCase()} {c.abilities[a]}
        </Check>
      ))}
      <div className="row">
        <Button className="btn--primary" disabled={picks.length !== count} onPress={() => go(picks)}>
          Level up
        </Button>
        {count > 0 && <Button onPress={() => go(rollPicks(c.abilities))}>Pick {COUNT_WORDS[count]} at random and level up</Button>}
      </div>
    </section>
  );
}

export function Sheet({
  c,
  up,
  saved,
  failed,
  onRoll,
}: {
  c: Character;
  up: Up;
  saved: SaveState;
  failed: string;
  onRoll: (label: string, detail: string, total: number) => void;
}) {
  const slots = slotCount(c.abilities.con);
  const dead = c.wounds >= slots; // p. 6: all slots filled with wounds
  const next = LEVELS[c.level]?.xp; // undefined at level 10
  return (
    <>
      <h1>{c.name.trim() || 'Unnamed'}</h1>
      <p>
        Level {c.level} {LEVELS[c.level - 1]?.title} · {c.careers.join(', ')}
        <span className="dim">{saveText(saved) && ` · ${saveText(saved)}`}</span>
      </p>
      {c.description && <p>{c.description}</p>}
      <p className="warn" role="alert">
        {failed}
      </p>

      <div className="cols">
        <div>
          <section aria-labelledby="abilities">
            <TableTitle>
              <span id="abilities">ABILITIES</span>
            </TableTitle>
            <AbilityScores scores={c.abilities} />
            <Hint>
              Spell books per day: {c.abilities.int} (INT). Companions and patron blessings: {c.abilities.cha} (CHA). Item slots and wounds:
              10 + CON.
            </Hint>
          </section>

          <section aria-labelledby="vitals">
            <TableTitle>
              <span id="vitals">VITALS</span>
            </TableTitle>
            <p>
              Armor Class <b>{armorClass(c.items)}</b>. Slots used {slotsUsed(c.items, c.coins)} of {slots}.
            </p>
            <Counter
              label="HP"
              value={c.hp}
              max={c.hpMax}
              warn={c.hp === 0}
              note={`of ${c.hpMax}`}
              onChange={(v) => up((d) => void (d.hp = v))}
            />
            <Counter
              label="Wounds"
              value={c.wounds}
              max={slots}
              warn={c.wounds > 0}
              note={`of ${slots}`}
              onChange={(v) => up((d) => void (d.wounds = v))}
            />
            <p className="warn" role="status">
              {dead && 'Every slot is filled with a wound: this character is dead (p. 6).'}
              {!dead && c.hp === 0 && 'At 0 HP, each point of damage fills a slot with a wound, from the highest down (p. 6).'}
            </p>
            <div className="row">
              <Button disabled={dead} onPress={() => up((d) => void (d.hp = d.hpMax))}>
                Rest: HP to maximum
              </Button>
              <Button disabled={c.wounds === 0} onPress={() => up((d) => void d.wounds--)}>
                Safe haven: heal a wound
              </Button>
            </div>
            <Hint>Rest needs two watches of sleep and a meal the night before; a safe haven heals a wound too (p. 6).</Hint>
            <div className="row">
              <NumField label="XP" value={c.xp} max={MAX_XP} onChange={(v) => up((d) => void (d.xp = v))} />
              <NumField label="Coins" value={c.coins} max={MAX_XP} onChange={(v) => up((d) => void (d.coins = v))} />
            </div>
            <Hint>
              {next === undefined ? 'Level 10 is the top.' : `Level ${c.level + 1} at ${next.toLocaleString('en-US')} XP.`} A coin of
              treasure brought back from a dangerous place is 1 XP (p. 6).
            </Hint>
          </section>

          {levelFor(c.xp) > c.level && <LevelUp c={c} up={up} />}
        </div>
        <div>
          <Inventory c={c} up={up} />
          <Roller c={c} onRoll={onRoll} />

          <section aria-labelledby="details">
            <TableTitle>
              <span id="details">DETAILS</span>
            </TableTitle>
            <DetailFields c={c} up={up} />
          </section>

          <section aria-labelledby="notes">
            <TableTitle>
              <span id="notes">NOTES</span>
            </TableTitle>
            <Field max={MAX_PROSE} label="Notes" area value={c.notes} onChange={(v) => up((d) => void (d.notes = v))} />
          </section>
        </div>
      </div>
    </>
  );
}
