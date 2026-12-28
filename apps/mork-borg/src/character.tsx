import { useState } from 'react';
import { Check, Counter, EmptyState, ErrorNote, Field, Hint, NumField, Select } from '@dice-jar/browser';
import { Action, Facts, Form, Items, Picks, Row, Score, defineView, type SectionProps } from '@dice-jar/app';
import { MAX_LINE, MAX_SILVER, className, isBlank, isCreated, newCharacter, schema, summary, type Character } from '@/model/character';
import {
  ABILITIES,
  ABILITY_NAMES,
  CLASSLESS,
  DEFAULT_DR,
  DRS,
  KIND_ABILITY,
  KIND_NAMES,
  capacity,
  carried,
  isCarried,
  isRanged,
  isScroll,
  isShield,
  maxCarry,
  omenDie,
  rollName,
  roomOf,
  signed,
  testDr,
  weaponDice,
  type Ability,
  type Item,
  type RollKind,
} from '@/rules';
import { CLASSES, classById } from '@/rules/data/classes';
import { ARMOR } from '@/rules/data/tables';
import {
  attack,
  better,
  broken,
  damage,
  dailyPowers,
  freeRoll,
  infection,
  isArmored,
  newFlesh,
  newGear,
  regainOmens,
  rest,
  takeDamage,
  test,
} from '@/rules/results';
import { TableRolls } from '@/custom/TableRolls';

type Props = SectionProps<Character>;

const canRead = (c: Character) => !classById(c.classId)?.illiterate || c.items.some(isScroll); // p. 46
const tooHeavy = (c: Character) => carried(c.items) > maxCarry(c.abilities.str, c.items); // p. 28

export default defineView({
  schema,
  empty: newCharacter,
  isBlank,
  summary,
  create: {
    finish: 'Begin',
    isDone: isCreated,
    done: (c) => void (c.created = true),
    steps: [
      { id: 'class', title: 'Choose a class', source: 'Optional (Barebones p. 21)', Body: PickClass },
      {
        id: 'flesh',
        title: 'Roll your flesh',
        source: 'Barebones pp. 27, 29, 37',
        missing: (c) => c.hpMax < 1 && 'Roll abilities and hit points',
        Body: RollFlesh,
      },
      {
        id: 'gear',
        title: 'What you own',
        source: 'Barebones pp. 21-23',
        missing: (c) => c.silver < 1 && 'Roll your equipment',
        Body: RollGear,
      },
      {
        id: 'load',
        title: 'What you carry',
        source: 'Barebones p. 28',
        when: (c) => c.silver > 0,
        missing: (c) => tooHeavy(c) && 'Drop something: no more than twice Strength + 8',
        Body: Inventory,
      },
      { id: 'name', title: 'Name it', source: 'If you wish (Barebones p. 21)', Body: Name },
    ],
  },
  sheet: [
    { id: 'rolls', title: 'Roll', source: 'Barebones pp. 28-31', Body: Roller },
    { id: 'abilities', title: 'Abilities', source: 'Barebones pp. 27, 33', Body: Abilities },
    { id: 'flesh', title: 'Flesh', source: 'Barebones pp. 23, 29, 31', Body: Flesh },
    { id: 'omens', title: 'Omens', source: 'Barebones p. 37', Body: Omens },
    { id: 'powers', title: 'Powers', source: 'Barebones p. 34', when: canRead, Body: Powers },
    { id: 'gear', title: 'What you carry', source: 'Barebones p. 28', Body: Gear },
    { id: 'class', title: 'Class', source: 'Barebones p. 21', Body: ClassNotes },
    { id: 'notes', title: 'Notes', Body: Notes },
  ],
});

const diceOf = (x: { silver: string; omens: string; hp: string }) =>
  `${x.silver.replaceAll('*', '×')}s · ${x.omens} Omens · HP TOU+${x.hp}`;
const CLASS_OPTIONS = [
  { value: '' as const, label: CLASSLESS.name, text: `The core rules, no class (p. 21). ${diceOf(CLASSLESS)}` },
  ...CLASSES.map((c) => ({ value: c.id, label: c.name, text: `${c.source}. ${diceOf(c)}` })),
];

function PickClass({ record, up }: Props) {
  // Each class rolls its own abilities, hit points and gear, so a new class starts the character over. The name stays.
  const handlePick = (id: Character['classId']) => up((c) => void Object.assign(c, newCharacter(id), { name: c.name }));
  return (
    <>
      <Picks label="Class" value={record.classId} options={CLASS_OPTIONS} onChange={handlePick} />
      <ClassNotes record={record} />
    </>
  );
}

const ABILITY_OPTIONS = ABILITIES.map((a) => ({ value: a, label: ABILITY_NAMES[a] }));

function RollFlesh({ record, up }: Props) {
  const [best, setBest] = useState<Ability[]>([]);
  const handleRoll = () => {
    const flesh = newFlesh(record, best);
    up((c) => void Object.assign(c, flesh));
  };
  return (
    <>
      {!record.classId && (
        <Picks
          label="Without a class, two abilities roll 4d6 and drop the lowest"
          count={2}
          value={best}
          options={ABILITY_OPTIONS}
          onChange={setBest}
        />
      )}
      <Action onPress={handleRoll}>{record.hpMax ? 'Roll again' : 'Roll abilities and hit points'}</Action>
      {record.hpMax > 0 && (
        <Facts
          rows={[
            ...ABILITIES.map((a) => ({ label: ABILITY_NAMES[a], value: signed(record.abilities[a]) })),
            { label: 'HP', value: record.hpMax },
            { label: 'Omens', value: record.omens },
          ]}
        />
      )}
    </>
  );
}

function RollGear({ record, up }: Props) {
  const armor = ARMOR[record.armor]!;
  const handleRoll = () => {
    const gear = newGear(record);
    up((c) => void Object.assign(c, gear));
  };
  return (
    <>
      <Action off={record.hpMax < 1 && 'Roll your abilities first'} onPress={handleRoll}>
        {record.silver ? 'Roll again' : 'Roll your equipment'}
      </Action>
      {record.silver > 0 && (
        <Facts
          rows={[
            { label: 'Silver', value: record.silver },
            { label: 'Armor', value: armor.reduce ? `${armor.name} (−${armor.reduce} damage)` : armor.name },
            { label: 'Features', value: record.features.join(', ') || 'None' },
          ]}
        />
      )}
    </>
  );
}

function Name({ field, up }: Props) {
  const handleRoll = () => {
    const name = rollName();
    up((c) => void (c.name = name));
  };
  return (
    <Row>
      <Field {...field('name')} label="Name" />
      <Action onPress={handleRoll}>Roll name</Action>
    </Row>
  );
}

const KIND_OPTIONS = (['test', 'melee', 'ranged', 'defence'] as const).map((value) => ({ value, label: KIND_NAMES[value] }));
const DR_OPTIONS = DRS.map((x) => ({ value: String(x.dr), label: `DR${x.dr}: ${x.label}` }));

function Roller({ record, act }: Props) {
  const [kind, setKind] = useState<RollKind>('test');
  const [picked, setPicked] = useState<Ability>('str');
  const [base, setBase] = useState(DEFAULT_DR);
  const [dice, setDice] = useState('d6');
  const [bad, setBad] = useState('');
  const ability = kind === 'test' ? picked : KIND_ABILITY[kind];
  const { dr, why } = testDr(record, kind, ability, base);
  const abilities = ABILITY_OPTIONS.map((o) => ({ ...o, label: `${o.label} ${signed(record.abilities[o.value])}` }));
  const handleDice = () => {
    const r = freeRoll(dice);
    if (typeof r === 'string') return setBad(r);
    setBad('');
    act(r);
  };
  return (
    <>
      <Form action="Roll d20" onSubmit={() => act(test(record, kind, ability, base))}>
        <Select visible label="Roll type" value={kind} options={KIND_OPTIONS} onChange={setKind} />
        {kind === 'test' && <Select visible label="Ability" value={picked} options={abilities} onChange={setPicked} />}
        <Select visible label="Difficulty" value={String(base)} options={DR_OPTIONS} onChange={(v) => setBase(Number(v))} />
      </Form>
      <Hint>{`DR${dr}${why && ` = ${why}`}`}</Hint>
      <Form action="Roll dice" onSubmit={handleDice}>
        <Field label="Dice" max={MAX_LINE} value={dice} onChange={setDice} />
      </Form>
      <ErrorNote>{bad}</ErrorNote>
      <TableRolls />
    </>
  );
}

function Abilities({ record, act }: Props) {
  const [changes, setChanges] = useState<string[]>([]);
  const handleBetter = () => {
    const got = better(record);
    act(got.result);
    setChanges(got.changes);
  };
  return (
    <>
      <Row className="scores">
        {ABILITIES.map((a) => {
          const { dr } = testDr(record, 'test', a);
          return (
            <Score
              key={a}
              label={ABILITY_NAMES[a]}
              value={record.abilities[a]}
              text={signed(record.abilities[a])}
              onRoll={() => act(test(record, 'test', a))}
            >
              {dr !== DEFAULT_DR && <Hint>tests at DR{dr}</Hint>}
            </Score>
          );
        })}
      </Row>
      <Hint>Click an ability to test it. DR12, plus what your armor, load and class add.</Hint>
      <Action
        className="btn--better"
        confirm="Only when the GM says so (Barebones p. 33). The whole table sees it, and it cannot be undone."
        onPress={handleBetter}
      >
        Get better
      </Action>
      {changes.map((line) => (
        <Hint key={line}>{line}</Hint>
      ))}
    </>
  );
}

function Flesh({ record: c, field, act }: Props) {
  const [hit, setHit] = useState(0);
  const [soak, setSoak] = useState(true);
  const dead = c.hp < 0 && 'Already dead';
  const noRest = dead || (c.infected ? 'Infected: rest heals nothing' : !c.food && 'No food: no healing');
  const soaks = [c.armorTier > 0 && `Armor −${ARMOR[c.armorTier]!.reduce}`, c.items.some(isShield) && 'shield −1']
    .filter(Boolean)
    .join(', ');
  const handleDamage = () => {
    act(takeDamage(c, hit, soak));
    setHit(0);
  };
  return (
    <>
      <Row>
        <Counter {...field('hp')} label="HP" className="counter--hp" min={-1} max={c.hpMax} warn={c.hp <= 0} />
        <NumField {...field('hpMax')} label="Max HP" min={1} />
      </Row>
      <ErrorNote>{c.hp < 0 ? 'Dead' : c.hp === 0 && 'Broken: roll on the table (p. 29).'}</ErrorNote>
      <Form className="form--damage" action="Take damage" off={dead || (hit < 1 && 'Enter the damage')} onSubmit={handleDamage}>
        <NumField label="Damage" value={hit || undefined} placeholder="0" max={999} asTyped onChange={setHit} />
        {isArmored(c) && (
          <Check selected={soak} onChange={setSoak}>
            {soaks}
          </Check>
        )}
      </Form>
      <Row>
        <Action off={noRest} onPress={() => act(rest(c, 'breather', 'Breather'))}>
          Breather +d4
        </Action>
        <Action off={noRest} onPress={() => act(rest(c, 'sleep', "Night's sleep"))}>
          Night's sleep +d6
        </Action>
        {c.hp === 0 && <Action onPress={() => act(broken(c))}>Roll on Broken</Action>}
        {c.infected && !dead && <Action onPress={() => act(infection())}>Infection: lose d6</Action>}
        <Check {...field('infected')}>Infected</Check>
      </Row>
    </>
  );
}

function Omens({ record, field, act }: Props) {
  return (
    <Row>
      <Counter
        {...field('omens')}
        label="Omens"
        className="counter--omens"
        note="Spend one: max damage, reroll a die, −d6 damage taken, cancel a crit or fumble, or DR −4."
      />
      <Action off={record.omens > 0 && 'Omens remain'} onPress={() => act(regainOmens(record))}>
        Regain {omenDie(record.classId, record.features)}
      </Action>
    </Row>
  );
}

function Powers({ record, field, act }: Props) {
  return (
    <Row>
      <Counter {...field('powers')} label="Powers today" note="Reading a scroll is a Presence DR12 test; failing costs d2 HP (p. 34)." />
      <Action onPress={() => act(dailyPowers(record))}>Morning: Presence + d4</Action>
    </Row>
  );
}

const ARMOR_OPTIONS = ARMOR.map((a, i) => ({ value: String(i), label: a.name }));

function Gear({ record: c, field, up, act }: Props) {
  const [amount, setAmount] = useState(0);
  const armor = ARMOR[c.armor]!;
  const pay = (by: number) => {
    up((d) => void (d.silver = Math.min(MAX_SILVER, d.silver + by)));
    setAmount(0);
  };
  return (
    <>
      <Row className="row--silver">
        <Facts rows={[{ label: 'Silver', value: c.silver }]} />
        <NumField label="Amount" value={amount || undefined} placeholder="0" max={MAX_SILVER} asTyped onChange={setAmount} />
        <Action off={amount < 1 && 'Enter an amount'} onPress={() => pay(amount)}>
          Gain
        </Action>
        <Action off={amount < 1 ? 'Enter an amount' : amount > c.silver && 'Not that much silver'} onPress={() => pay(-amount)}>
          Spend
        </Action>
      </Row>
      <Row>
        <Select
          visible
          label="Armor"
          value={String(c.armor)}
          options={ARMOR_OPTIONS}
          onChange={(v) => up((d) => void (d.armor = d.armorTier = Number(v)))}
        />
        {c.armor > 0 && (
          <Counter
            {...field('armorTier')}
            label="Armor tier"
            max={c.armor}
            note={c.armorTier ? `−${ARMOR[c.armorTier]!.reduce} damage` : 'ruined'}
          />
        )}
        <Counter {...field('food')} label="Days of food" />
      </Row>
      {armor.agility > 0 && (
        <Hint>{`Agility tests DR +${armor.agility}, defence DR +${armor.defence}. Crits and fumbles drop a tier (pp. 23, 31).`}</Hint>
      )}
      <Inventory record={c} up={up} act={act} />
    </>
  );
}

/** A container takes no slot, and an animal or the wagon is not carried (p. 28). */
const takesSlot = (i: Item) => isCarried(i) && !roomOf(i);
/** The line under an item: its slot, its note, and what it does to the load. */
const about = (c: Character, i: Item, index: number) => {
  const slot = takesSlot(i) ? c.items.slice(0, index + 1).filter(takesSlot).length : 0;
  return [
    slot > 0 && `slot ${slot}`,
    slot > capacity(c.abilities.str, c.items) && 'over the free load',
    i.note,
    roomOf(i) > 0 && `adds room for ${roomOf(i)}`,
    !isCarried(i) && 'not carried',
  ]
    .filter(Boolean)
    .join(' · ');
};

function Inventory({ record: c, up, act }: Pick<Props, 'record' | 'up' | 'act'>) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const n = carried(c.items);
  const free = capacity(c.abilities.str, c.items);
  const full = n >= maxCarry(c.abilities.str, c.items);
  const update = (change: (items: Item[]) => Item[]) => up((d) => void (d.items = change(d.items)));
  const handleAdd = () => {
    update((items) => [...items, { name: name.trim(), note: note.trim() }]);
    setName('');
    setNote('');
  };
  return (
    <>
      <Facts rows={[{ label: 'Carried', value: `${n} of ${free}` }]} />
      <ErrorNote>
        {tooHeavy(c)
          ? 'More than twice Strength + 8 is impossible to carry (p. 28): drop something.'
          : n > free && 'Overburdened: Strength and Agility tests are DR +2 (p. 28).'}
      </ErrorNote>
      <Items label="Inventory" items={c.items} name={(i) => i.name} update={update}>
        {(i, index) => (
          <>
            <Hint>{about(c, i, index)}</Hint>
            {weaponDice(i) && (
              <>
                <Action className="btn--strike" onPress={() => act(attack(c, i))}>
                  {isRanged(i) ? 'Shoot' : 'Strike'}
                </Action>
                <Action onPress={() => act(damage(i))}>{weaponDice(i)}</Action>
              </>
            )}
          </>
        )}
      </Items>
      {c.items.length === 0 && <EmptyState>Empty, for now.</EmptyState>}
      <Form action="Add item" off={full ? 'No more room' : !name.trim() && 'Name an item'} onSubmit={handleAdd}>
        <Field label="New item" max={MAX_LINE} value={name} onChange={setName} />
        <Field label="Note" max={MAX_LINE} value={note} onChange={setNote} />
      </Form>
    </>
  );
}

function ClassNotes({ record }: Pick<Props, 'record'>) {
  const cls = classById(record.classId);
  if (!cls)
    return (
      <>
        <Facts rows={[{ label: 'Class', value: 'Classless' }]} />
        <Hint>Without a class: d2 Omens, HP Toughness + d8, and two abilities roll 4d6 dropping the lowest (pp. 21, 27, 29, 37).</Hint>
      </>
    );
  // A pick that is itself a thing you carry lives in the gear, so dropping it there drops it everywhere.
  const gifts = record.features.filter((f) => cls.table?.rows.find((r) => r.name === f)?.item !== true);
  return (
    <>
      <Facts
        rows={[
          { label: 'Class', value: className(record) },
          ...(gifts.length ? [{ label: cls.table?.label ?? 'Gifts', value: gifts.join(', ') }] : []),
        ]}
      />
      {cls.rules.map((rule) => (
        <Hint key={rule}>{rule}</Hint>
      ))}
      <Hint>The rest is in {cls.source}</Hint>
    </>
  );
}

function Notes({ field }: Props) {
  return (
    <>
      <Field {...field('name')} label="Name" />
      <Field {...field('notes')} label="Notes" area />
    </>
  );
}
