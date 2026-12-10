import { useEffect, useRef, useState, type Ref } from 'react';
import { Button as AriaButton, Heading } from 'react-aria-components';
import { Select, Check, Counter, Hint, Modal, Button, Field, NumField } from '@dice-jar/browser';
import { roll } from '@dice-jar/dice';
import type { RollDoc } from '@/lib/games';
import { MAX_ITEMS, MAX_SILVER, className, type Character, MAX_LINE, MAX_PROSE } from '@/model/character';
import {
  ABILITIES,
  DEFAULT_DR,
  REST,
  betterChanges,
  getBetter,
  healed,
  isRanged,
  isScroll,
  omenDie,
  rollBroken,
  rollHurt,
  rollOmens,
  rollPowers,
  rollTest,
  signed,
  testDr,
  weaponDice,
  weaponDr,
  type Ability,
  type Item,
  type RollKind,
  isShield,
} from '@/rules';
import { classById } from '@/rules/data/classes';
import { ARMOR } from '@/rules/data/tables';
import { Amount, type Up } from '@/ui';
import { Outcome, SectionTitle, Tag } from '@/ui/bits';
import { Abilities, ClassNotes } from './Abilities';
import { Inventory } from './Inventory';
import { Roller, type OnRoll } from './Roller';

/** A roll as the sheet shows it: the big number, and a crit or fumble on an attack or defence (p. 31). */
/** The value a roll's colour is keyed on: only a test has one. */
const resultOf = (success?: boolean) => (success === true ? 'success' : success === false ? 'failure' : undefined);

interface Rolled {
  label: string;
  detail: string;
  total: number;
  /** A test's result, which colours the numeral; left out for damage and other rolls. */
  success?: boolean;
  crit?: boolean;
  fumble?: boolean;
}
type Act = (r: Rolled) => void;

/** The Die's big numeral and what it means; the line is announced. */
const LastRoll = ({ last, box }: { last: Rolled | null; box?: Ref<HTMLDivElement> }) => (
  <div
    ref={box}
    className="last-roll"
    data-result={resultOf(last?.success)}
    data-crit={last?.crit || undefined}
    data-fumble={last?.fumble || undefined}
  >
    <span className="last-roll__num" aria-hidden>
      {last ? last.total : '?'}
    </span>
    {last?.crit && <span className="last-roll__verdict micro-label">Crit</span>}
    {last?.fumble && <span className="last-roll__verdict micro-label">Fumble</span>}
    <p role="status" className="last-roll__text">
      {last ? (
        <>
          <b>{last.label}</b>: <Outcome text={last.detail} />
        </>
      ) : (
        'Nothing rolled yet. Click an ability, a weapon or Roll d20.'
      )}
    </p>
  </div>
);

/** Whether the element is on screen; true until measured, so nothing flashes on first paint. */
function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setOn(e!.isIntersecting));
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return [ref, on] as const;
}

/** The last roll pinned to the bottom edge while the roll panel is scrolled away, so a test or attack made further down shows its result. Hidden from screen readers: the panel already announced it. */
const RollBar = ({ last }: { last: Rolled }) => (
  <div className="roll-bar" data-result={resultOf(last.success)} data-loud={last.crit || last.fumble || undefined} aria-hidden>
    <span className="roll-bar__num">{last.total}</span>
    <span className="roll-bar__text">
      <b>
        {last.crit ? 'Crit · ' : last.fumble ? 'Fumble · ' : ''}
        {last.label}
      </b>
      : <Outcome text={last.detail} />
    </span>
  </div>
);

// A 7×6 pixel heart, and its outline for a lost hit point.
const HEART = 'M1 0h2v1H1zM4 0h2v1H4zM0 1h7v2H0zM1 3h5v1H1zM2 4h3v1H2zM3 5h1v1H3z';
const HEART_EMPTY = 'M1 0h2v1H1zM4 0h2v1H4zM0 1h1v2H0zM3 1h1v1H3zM6 1h1v2H6zM1 3h1v1H1zM5 3h1v1H5zM2 4h1v1H2zM4 4h1v1H4zM3 5h1v1H3z';

/** HitPoints: 0 is broken, below 0 is dead (p. 29). Damage goes through armor (p. 23); rest heals d4 or d6 unless infected (p. 31). */
function Vitals({ c, up, act }: { c: Character; up: Up; act: Act }) {
  const [damage, setDamage] = useState(0);
  const [soak, setSoak] = useState(true);
  const dead = c.hp < 0;
  const broken = c.hp === 0;
  const shield = c.items.some(isShield);
  const armored = c.armorTier > 0 || shield;
  const lose = (n: number) => up((d) => void (d.hp = Math.max(-99, d.hp - n)));
  const rest = (kind: keyof typeof REST, label: string) => {
    const n = roll(REST[kind]).total;
    up((d) => void (d.hp = healed(d.hp, d.hpMax, n)));
    act({ label, detail: `${REST[kind]} ${n}: HP ${healed(c.hp, c.hpMax, n)} of ${c.hpMax}`, total: n });
  };
  const take = () => {
    const r = armored && soak ? rollHurt(damage, c.armorTier, shield) : { taken: damage, detail: `${damage}` };
    lose(r.taken);
    act({ label: 'Took damage', detail: `${r.detail}: HP ${Math.max(-99, c.hp - r.taken)} of ${c.hpMax}`, total: r.taken });
    setDamage(0);
  };
  // One heart per hit point; past 30 each heart stands for several, so the row stays one line.
  const hearts = Math.min(c.hpMax, 30);
  const left = Math.round((Math.max(0, c.hp) * hearts) / Math.max(1, c.hpMax));
  return (
    <div className="hp vitals" data-broken={broken || undefined}>
      {(broken || dead) && <span className="hp__state redact redact--signal">{dead ? 'Dead' : 'Broken'}</span>}
      <div className="vitals__row">
        <span className="vitals__key micro-label" aria-hidden>
          HP
        </span>
        <div className="vitals__val vitals__val--stack">
          <div className="vitals__line" role="group" aria-label="HP">
            {/* The steppers sit either side of the HP they change, so they don't read as changing the max beside them */}
            <AriaButton className="step" aria-label="Decrease HP" isDisabled={c.hp <= -1} onPress={() => up((d) => void d.hp--)}>
              −
            </AriaButton>
            <output className="vitals__cur">{c.hp}</output>
            <AriaButton className="step" aria-label="Increase HP" isDisabled={c.hp >= c.hpMax} onPress={() => up((d) => void d.hp++)}>
              +
            </AriaButton>
            <span className="vitals__of" aria-hidden>
              of max
            </span>
            <NumField
              className="field--num"
              label="Max HP"
              value={c.hpMax}
              min={1}
              max={999}
              onChange={(v) => up((d) => void (d.hpMax = v))}
            />
          </div>
          <div className="hearts" aria-hidden>
            {Array.from({ length: hearts }, (_, i) => (
              <svg key={i} className="heart" data-lost={i >= left || undefined} viewBox="0 0 7 6" shapeRendering="crispEdges">
                <path d={i >= left ? HEART_EMPTY : HEART} />
              </svg>
            ))}
          </div>
        </div>
      </div>
      <form
        className="vitals__row"
        onSubmit={(e) => {
          e.preventDefault();
          if (damage > 0 && !dead) take();
        }}
      >
        <span className="vitals__key micro-label" aria-hidden>
          Damage
        </span>
        <div className="vitals__val">
          <Amount label="Damage" value={damage} max={999} onChange={setDamage} />
          <button className="btn" data-variant="signal" data-size="sm" disabled={damage < 1 || dead}>
            {dead ? 'Already dead' : 'Take damage'}
          </button>
          {armored && (
            <Check selected={soak} onChange={setSoak}>
              {[c.armorTier > 0 && `Armor −${ARMOR[c.armorTier]!.reduce}`, shield && 'shield −1'].filter(Boolean).join(', ')}
            </Check>
          )}
        </div>
      </form>
      <div className="vitals__row">
        <span className="vitals__key micro-label" aria-hidden>
          Rest
        </span>
        <div className="vitals__val">
          <Button variant="ghost" size="sm" disabled={dead || c.infected || !c.food} onPress={() => rest('breather', 'Breather')}>
            {c.food ? 'Breather +d4' : 'No food: no healing'}
          </Button>
          <Button variant="ghost" size="sm" disabled={dead || c.infected || !c.food} onPress={() => rest('sleep', "Night's sleep")}>
            {c.food ? "Night's sleep +d6" : 'Find food first'}
          </Button>
          {broken && (
            <Button
              size="sm"
              variant="signal"
              onPress={() => {
                const r = rollBroken(c.hpMax);
                if (r.hp !== null) up((d) => void (d.hp = r.hp!));
                act({ label: 'Broken', detail: r.text, total: r.hp ?? 0 });
              }}
            >
              Roll on Broken
            </Button>
          )}
          {c.infected && !dead && (
            <Button
              size="sm"
              variant="signal"
              onPress={() => {
                const n = roll('d6').total;
                lose(n);
                act({ label: 'Infection', detail: `loses d6 ${n} HP for the day`, total: n });
              }}
            >
              Infection: lose d6
            </Button>
          )}
          <Check selected={c.infected} onChange={(v) => up((d) => void (d.infected = v))}>
            Infected
          </Check>
          {c.infected && <p className="hp__note">Infected: rest heals nothing; lose d6 HP a day (p. 31).</p>}
          {broken && <p className="hp__note">Broken: roll on the table (p. 29).</p>}
        </div>
      </div>
    </div>
  );
}

/** Asks first, since it can't be undone (Barebones p. 33), then says what changed. */
function GetBetter({ onRoll, onClose }: { onRoll: () => string[]; onClose: () => void }) {
  const [result, setResult] = useState<string[] | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  // Roll it leaves with the roll, so focus goes to what came of it instead of falling out of the dialog.
  useEffect(() => void (result && title.current?.focus()), [result]);
  return (
    <Modal open onClose={onClose} role={result ? 'dialog' : 'alertdialog'}>
      <Heading slot="title" className="modal__title" ref={title} tabIndex={-1}>
        {result ? 'Better. Or worse.' : 'Get better?'}
      </Heading>
      {result ? (
        <div role="status">
          <ul className="better">
            {result.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p>
          Only when the GM says so (Barebones p. 33). HP may rise, every ability shifts on a d6, and you search the debris. The whole table
          sees it, and it can't be undone.
        </p>
      )}
      <div className="row">
        {result ? (
          <Button variant="slab" onPress={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="gore" onPress={() => setResult(onRoll())}>
              Roll it
            </Button>
            <Button variant="ghost" onPress={onClose}>
              Cancel
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}

/** Silver comes and goes; it can't go below nothing. */
function Silver({ c, up }: { c: Character; up: Up }) {
  const [amount, setAmount] = useState(0);
  const change = (by: number) => {
    up((d) => void (d.silver = Math.min(MAX_SILVER, d.silver + by)));
    setAmount(0);
  };
  return (
    <div className="strip">
      <div className="stat">
        <span className="micro-label">Silver</span>
        <output className="stat__value">{c.silver}</output>
      </div>
      <Amount label="Amount" value={amount} max={MAX_SILVER} onChange={setAmount} />
      <div className="strip__acts">
        <Button variant="ghost" size="sm" disabled={amount < 1} onPress={() => change(amount)}>
          Gain
        </Button>
        <Button variant="ghost" size="sm" disabled={amount < 1 || amount > c.silver} onPress={() => change(-amount)}>
          {amount > c.silver ? 'Not that much silver' : 'Spend'}
        </Button>
      </div>
    </div>
  );
}

export function Sheet({
  c,
  up,
  onRoll,
  saved,
  rolls,
}: {
  c: Character;
  up: Up;
  onRoll: OnRoll;
  /** 'saved' once the last change reached the server (or its offline queue); '' before any change. */
  saved: '' | 'saving' | 'saved';
  /** The table's latest rolls, newest first. */
  rolls?: readonly RollDoc[] | undefined;
}) {
  const [last, setLast] = useState<Rolled | null>(null);
  const [panel, panelOnScreen] = useOnScreen<HTMLDivElement>();
  const [renaming, setRenaming] = useState(false);
  const [askBetter, setAskBetter] = useState(false);
  const armor = ARMOR[c.armor]!;
  const powers = !classById(c.classId)?.illiterate || c.items.some(isScroll); // p. 46: a Fanged Deserter can't read scrolls

  const act: Act = (r) => {
    setLast(r);
    onRoll(r.label, r.detail, r.total);
  };
  const test = (kind: RollKind, ability: Ability, base = DEFAULT_DR, what = '') => act(rollTest(c, kind, ability, base, what));
  const attack = (w: Item) => (isRanged(w) ? test('ranged', 'pre', weaponDr(w), w.name) : test('melee', 'str', weaponDr(w), w.name));
  const damage = (w: Item) => {
    const r = roll(weaponDice(w)!);
    act({ label: `Damage with ${w.name}`, detail: `${r.notation} ${r.breakdown} = ${r.total}`, total: r.total });
  };
  const better = () => {
    const r = getBetter(c, MAX_ITEMS);
    up((d) => {
      d.hpMax = r.hpMax;
      d.abilities = r.abilities;
      d.silver = Math.min(MAX_SILVER, d.silver + r.silver);
      if (r.item) d.items.push(r.item);
    });
    act({ label: 'Getting better', detail: r.lines.join('; '), total: r.hpMax });
    return betterChanges(c, r);
  };

  return (
    <>
      <div className="sheet-head">
        <h1 className="page-title">{c.name.trim() || 'Unnamed'}</h1>
        <Button variant="ghost" size="sm" onPress={() => setRenaming(!renaming)}>
          {renaming ? 'Done' : 'Rename'}
        </Button>
      </div>
      {renaming && <Field max={MAX_LINE} label="Name" value={c.name} onChange={(v) => up((d) => void (d.name = v))} />}
      <p className="micro-label">
        {className(c) || 'Classless'}
        <span className="saved">{saved === 'saved' ? ' · Saved' : saved === 'saving' ? ' · Saving…' : ''}</span>
      </p>
      <div className="tags">
        {c.infected && (
          <Tag variant="signal" glyph="☣">
            Infected
          </Tag>
        )}
        {c.hp === 0 && (
          <Tag variant="signal" glyph="‡">
            Broken
          </Tag>
        )}
        {c.hp < 0 && (
          <Tag variant="gore" glyph="†">
            Dead
          </Tag>
        )}
      </div>

      <section aria-labelledby="rolls">
        <SectionTitle index="I" id="rolls" kicker="Barebones pp. 28-31">
          Roll
        </SectionTitle>
        <div className="roll-panel">
          <LastRoll last={last} box={panel} />
          <Roller c={c} onTest={(k, a, b) => test(k, a, b)} onDice={(label, detail, total) => act({ label, detail, total })} />
        </div>
        {rolls && rolls.length > 0 && (
          <div className="log">
            <div className="log__head micro-label">At the table, newest first</div>
            <ol>
              {rolls.map((r) => (
                <li key={r.id}>
                  <span className="log__who">
                    {r.characterName || 'Unnamed'} · {r.label}
                  </span>
                  <span className="log__what">
                    <Outcome text={r.detail} />
                  </span>
                  <span className="log__res">{r.total}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      {last && !panelOnScreen && <RollBar last={last} />}
      <div className="cols">
        <div>
          <section aria-labelledby="abilities">
            <SectionTitle index="II" id="abilities" kicker="Barebones pp. 27, 33">
              Abilities
            </SectionTitle>
            <Abilities
              scores={c.abilities}
              onTest={(a) => test('test', a)}
              drs={Object.fromEntries(ABILITIES.map((a) => [a, testDr(c, 'test', a).dr])) as Record<Ability, number>}
            />
            <Hint>Click an ability to test it. DR12, plus what your armor, load and class add.</Hint>
            <Button variant="ghost" onPress={() => setAskBetter(true)}>
              Get better
            </Button>
            {askBetter && <GetBetter onRoll={better} onClose={() => setAskBetter(false)} />}
          </section>

          <section aria-labelledby="vitals">
            <SectionTitle index="III" id="vitals" kicker="Barebones pp. 23, 29, 31">
              Flesh
            </SectionTitle>
            <Vitals c={c} up={up} act={act} />
          </section>

          <section aria-labelledby="omens">
            <SectionTitle index="IV" id="omens" kicker="Barebones p. 37">
              {powers ? 'Omens and Powers' : 'Omens'}
            </SectionTitle>
            <div className="omens row" role="group" aria-label="Omens">
              <span className="micro-label">Omens</span>
              <span className="omens__row">
                {Array.from({ length: Math.min(c.omens, 12) }, (_, i) => (
                  <AriaButton key={i} className="pip" aria-label="Spend an Omen" onPress={() => up((d) => void d.omens--)} />
                ))}
              </span>
              <output>{c.omens}</output>
              <Button variant="ghost" size="sm" aria-label="Add an Omen" disabled={c.omens >= 99} onPress={() => up((d) => void d.omens++)}>
                +
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={c.omens > 0}
                onPress={() => {
                  const n = rollOmens(c.classId, c.features);
                  up((d) => void (d.omens = n));
                  act({ label: 'Omens regained', detail: `${omenDie(c.classId, c.features)} ${n}`, total: n });
                }}
              >
                {c.omens > 0 ? 'Omens remain' : `Regain ${omenDie(c.classId, c.features)}`}
              </Button>
            </div>
            <Hint>Click a pip to spend one: max damage, reroll a die, −d6 damage taken, cancel a crit or fumble, or DR −4.</Hint>
            {powers && (
              <>
                <div className="row">
                  <Counter label="Powers today" value={c.powers} max={99} onChange={(v) => up((d) => void (d.powers = v))} />
                  <Button
                    variant="ghost"
                    onPress={() => {
                      const n = rollPowers(c.abilities.pre);
                      up((d) => void (d.powers = n));
                      act({ label: 'Powers for the day', detail: `Presence ${signed(c.abilities.pre)} + d4 = ${n}`, total: n });
                    }}
                  >
                    Morning: Presence + d4
                  </Button>
                </div>
                <Hint>Reading a scroll is a Presence DR12 test; failing costs d2 HP (p. 34).</Hint>
              </>
            )}
          </section>
        </div>

        <div>
          <section aria-labelledby="gear">
            <SectionTitle index="V" id="gear" kicker="Barebones p. 28">
              What you carry
            </SectionTitle>
            <Silver c={c} up={up} />
            <div className="strip">
              <Select
                visible
                label="Armor"
                value={c.armor}
                onChange={(v) =>
                  up((d) => {
                    d.armor = d.armorTier = Number(v);
                  })
                }
              >
                {ARMOR.map((a, i) => (
                  <option key={a.name} value={i}>
                    {a.name}
                  </option>
                ))}
              </Select>
              {c.armor > 0 && (
                <Counter
                  label="Armor tier"
                  note={c.armorTier ? `−${ARMOR[c.armorTier]!.reduce} damage` : 'ruined'}
                  value={c.armorTier}
                  max={c.armor}
                  onChange={(v) => up((d) => void (d.armorTier = v))}
                />
              )}
              <Counter label="Days of food" value={c.food} max={99} onChange={(v) => up((d) => void (d.food = v))} />
            </div>
            {armor.agility > 0 && (
              <Hint>
                Agility tests DR +{armor.agility}, defence DR +{armor.defence}. Crits and fumbles drop a tier (pp. 23, 31).
              </Hint>
            )}
            <Inventory c={c} up={up} onAttack={attack} onDamage={damage} />
          </section>

          <section aria-labelledby="class">
            <SectionTitle index="VI" id="class" kicker={classById(c.classId)?.source ?? 'Barebones p. 21'}>
              {className(c) || 'No class'}
            </SectionTitle>
            <ClassNotes classId={c.classId} features={c.features} background={c.background} />
          </section>

          <section aria-labelledby="notes">
            <SectionTitle index="VII" id="notes" kicker="Spilled from your skull, not a page">
              Notes
            </SectionTitle>
            <Field max={MAX_PROSE} label="Notes" area value={c.notes} onChange={(v) => up((d) => void (d.notes = v))} />
          </section>
        </div>
      </div>
    </>
  );
}
