import { useState } from 'react';
import { Check, Counter, ErrorNote, Field, Hint, NumField, Select } from '@dice-jar/browser';
import { Action, Facts, Form, Items, Row, Score, defineView, type SectionProps } from '@dice-jar/app';
import { freeRoll } from '@dice-jar/app/freeRoll';
import {
  MAX_ITEMS,
  MAX_LINE,
  hasRoom,
  isBlank,
  isCreated,
  missingAt,
  newCharacter,
  schema,
  summary,
  type Character,
  type Item,
} from '@/model/character';
import {
  ABILITIES,
  ABILITY_NAMES,
  ARMOR_PIECES,
  COINS_PER_SLOT,
  DEFAULT_DIFFICULTY,
  LEVELS,
  MAX_SCORE,
  STARTING_GEAR,
  START_POINTS,
  WEAPONS,
  armorClass,
  careerItems,
  carried,
  checkTarget,
  droppedSlots,
  isDead,
  levelFor,
  raisable,
  raiseCount,
  rollCareer,
  rollCoins,
  rollHp,
  rollPicks,
  rollScores,
  rollSpell,
  slotCount,
  slotsUsed,
  withCareer,
  withCareerItems,
  type Ability,
} from '@/rules';
import { CAREERS } from '@/rules/data/careers';
import { levelUp, rollCheck } from '@/rules/results';

type Props = SectionProps<Character>;

const gear = (name: string, slots = 1, armor = false): Item => ({ name, slots, armor });
const SPELLBOOK = 'Spellbook: ';
const COUNT_WORDS = ['no', 'one', 'two', 'three'];
const slotWord = (n: number) => `${n} ${n === 1 ? 'slot' : 'slots'}`;
const hasCareerItems = (c: Character) => careerItems(c.careers).length > 0;
const hasNextLevel = (c: Character) => levelFor(c.xp) > c.level;

export default defineView({
  schema,
  empty: newCharacter,
  isBlank,
  summary,
  create: {
    finish: 'Open sheet',
    isDone: isCreated,
    done: (c) => void (c.created = true),
    // The order of PC Creation (p. 4). `missingAt` holds the rules of each step.
    steps: [
      {
        id: 'abilities',
        title: 'Abilities and hit points',
        tab: 'Abilities',
        source: 'Knave 2e p. 4',
        missing: missingAt(0),
        Body: RollFlesh,
      },
      { id: 'career-1', title: 'First career', tab: 'Careers', source: 'Knave 2e pp. 4-5', missing: missingAt(1), Body: FirstCareer },
      { id: 'career-2', title: 'Second career', tab: 'Careers', Body: SecondCareer },
      { id: 'coins', title: 'Starting gear', tab: 'Gear', source: 'Knave 2e pp. 4, 38', missing: missingAt(2), Body: Coins },
      { id: 'from-careers', title: 'From your careers', tab: 'Gear', when: hasCareerItems, Body: CareerGear },
      { id: 'supplies', title: 'Supplies', tab: 'Gear', Body: Supplies },
      { id: 'spell-books', title: 'Spell books', tab: 'Gear', Body: SpellBooks },
      { id: 'armor', title: 'Armor (1 slot and 1 AP each)', tab: 'Gear', source: 'Knave 2e p. 38', Body: ArmorPieces },
      { id: 'weapons', title: 'Weapons', tab: 'Gear', source: 'Knave 2e pp. 20, 38', Body: Weapons },
      { id: 'gear', title: 'Gear', source: 'Knave 2e p. 6', Body: PackedGear },
      { id: 'details', title: 'Finishing touches', tab: 'Details', missing: missingAt(3), Body: Finishing },
      { id: 'so-far', title: 'Your character so far', tab: false, Body: SoFar },
    ],
  },
  sheet: [
    { id: 'character', title: 'Character', tab: false, Body: Who },
    { id: 'abilities', title: 'Abilities', Body: Abilities },
    { id: 'vitals', title: 'Vitals', source: 'Knave 2e p. 6', Body: Vitals },
    { id: 'level-up', title: 'Level up', source: 'Knave 2e p. 6', when: hasNextLevel, Body: LevelUp },
    { id: 'gear', title: 'Gear', source: 'Knave 2e p. 6', Body: Inventory },
    { id: 'rolls', title: 'Roll', source: 'Knave 2e pp. 6-7, 20', Body: Roller },
    { id: 'details', title: 'Details', Body: Details },
    { id: 'notes', title: 'Notes', Body: Notes },
  ],
});

function RollFlesh({ record: c, up }: Props) {
  const left = START_POINTS - Object.values(c.abilities).reduce((a, b) => a + b, 0);
  // Each roll is made here, because `up` runs its change more than once.
  const handleScores = () => {
    const scores = rollScores();
    up((d) => void (d.abilities = scores));
  };
  const handleHp = () => {
    const hp = rollHp();
    up((d) => void (d.hpMax = d.hp = hp));
  };
  return (
    <>
      <Hint>
        {`Place ${START_POINTS} points among your abilities, more than one in the same score if you like. Or let fate decide: roll 3d6, and each die adds 1 to the ability with its number (p. 4).`}
      </Hint>
      <Row>
        <Action onPress={handleScores}>Roll 3d6</Action>
        <Action onPress={() => up((d) => void ABILITIES.forEach((a) => (d.abilities[a] = 0)))}>Clear</Action>
        <Hint live>{left > 0 ? `${left} ${left === 1 ? 'point' : 'points'} left to place.` : 'All points placed.'}</Hint>
      </Row>
      <Row className="scores">
        {ABILITIES.map((a) => (
          <Counter
            key={a}
            className="counter--card"
            label={`${a.toUpperCase()} ${ABILITY_NAMES[a]}`}
            value={c.abilities[a]}
            max={left > 0 ? MAX_SCORE : c.abilities[a]}
            onChange={(v) => up((d) => void (d.abilities[a] = v))}
          />
        ))}
      </Row>
      <Hint>{`You start at level 1 with 0 XP and ${slotCount(c.abilities.con)} item slots (10 + CON). Your hit points start as a d6.`}</Hint>
      <Row>
        <Action onPress={handleHp}>Roll hit points</Action>
        <Hint live>{c.hpMax ? `${c.hpMax} hit points` : 'Not rolled yet'}</Hint>
      </Row>
    </>
  );
}

const CAREER_NAMES = CAREERS.map((x) => x.name);

function Career({ record: c, up, slot }: Pick<Props, 'record' | 'up'> & { slot: 0 | 1 }) {
  const name = c.careers[slot];
  const early = slot > c.careers.length;
  const options = [
    { value: '', label: '— choose —' },
    ...CAREER_NAMES.map((x) => ({ value: x, label: x, disabled: x === c.careers[1 - slot] })),
  ];
  const setCareer = (next: string) =>
    up((d) => {
      const careers = withCareer(d.careers, slot, next);
      d.items = withCareerItems(d.items, d.careers, careers, (n) => gear(n));
      d.careers = careers;
    });
  const handleRoll = () => setCareer(rollCareer(c.careers).name);
  return (
    <>
      {slot === 0 && <Hint>Roll or pick two careers (pp. 4-5). Each gives you three items.</Hint>}
      <Row>
        <Select visible label={`Career ${slot + 1}`} value={name ?? ''} disabled={early} options={options} onChange={setCareer} />
        <Action off={early && 'Choose the first career'} onPress={handleRoll}>
          {`Roll career ${slot + 1}`}
        </Action>
      </Row>
      {name && (
        <Facts
          rows={[
            { label: 'Career', value: name },
            { label: 'Items', value: careerItems([name]).join(', ') },
          ]}
        />
      )}
    </>
  );
}

function FirstCareer({ record, up }: Props) {
  return <Career record={record} up={up} slot={0} />;
}
function SecondCareer({ record, up }: Props) {
  return <Career record={record} up={up} slot={1} />;
}

function Coins({ record: c, up }: Props) {
  const handleRoll = () => {
    const coins = rollCoins();
    up((d) => void (d.coins = coins));
  };
  return (
    <>
      <Hint>
        {`Your careers' items are packed already: untick any you'd rather leave behind. You also get 3d6×10 coins, plus 2 rations, a 50' rope, 2 torches, a quiver of 20 arrows, armor pieces and weapons (p. 38), all as many as you can carry (p. 4).`}
      </Hint>
      <Row>
        <Action onPress={handleRoll}>Roll coins</Action>
        <Hint live>{`${c.coins} coins`}</Hint>
      </Row>
    </>
  );
}

const addItem = (up: Props['up'], item: Item) => up((d) => void d.items.push(item));
const dropItem = (up: Props['up'], name: string) =>
  up((d) => {
    const i = d.items.findIndex((x) => x.name === name);
    if (i >= 0) d.items.splice(i, 1);
  });

function CareerGear({ record: c, up }: Props) {
  const names = careerItems(c.careers);
  const ticked = carried(names, c.items);
  return (
    <>
      {names.map((n, i) => (
        <Check
          key={i}
          selected={ticked[i]!}
          disabled={!ticked[i] && !hasRoom(c, 1)}
          onChange={(on) => (on ? addItem(up, gear(n)) : dropItem(up, n))}
        >
          {n}
        </Check>
      ))}
    </>
  );
}

/** A tick for each name. A career's copy of a supply is not the supply: only copies beyond the career's count as picked here. */
// shortcut: an item does not keep its source. With the woodcutter's 50' rope left behind, a tick on the supply fills the career's box.
// Store the source when the stored shape may change.
function Ticks({ record: c, up, names, armor }: Pick<Props, 'record' | 'up'> & { names: readonly string[]; armor: boolean }) {
  const fromCareers = careerItems(c.careers);
  const has = (name: string) => c.items.filter((i) => i.name === name).length > fromCareers.filter((n) => n === name).length;
  return (
    <>
      {names.map((n) => (
        <Check
          key={n}
          selected={has(n)}
          disabled={!has(n) && !hasRoom(c, 1)}
          onChange={(on) => (on ? addItem(up, gear(n, 1, armor)) : dropItem(up, n))}
        >
          {n}
        </Check>
      ))}
    </>
  );
}

function Supplies({ record, up }: Props) {
  return <Ticks record={record} up={up} names={STARTING_GEAR} armor={false} />;
}
function ArmorPieces({ record, up }: Props) {
  return <Ticks record={record} up={up} names={ARMOR_PIECES} armor />;
}

function SpellBooks({ record: c, up }: Props) {
  const books = c.items.filter((i) => i.name.startsWith(SPELLBOOK)).length;
  const handleDraw = () => addItem(up, gear(SPELLBOOK + rollSpell()));
  const off = books >= c.abilities.int ? 'One for each point of INT' : !hasRoom(c, 1) && 'No free slot';
  return (
    <Row>
      <Action off={off} onPress={handleDraw}>
        Draw a random spell book
      </Action>
      <Hint>{`${books} of ${c.abilities.int} (one per point of INT, p. 4)`}</Hint>
    </Row>
  );
}

function Weapons({ record: c, up }: Props) {
  return (
    <>
      <Hint>{"A two-handed weapon deals d8 to a one-handed weapon's d6, but takes two slots (p. 38)."}</Hint>
      <Hint>{"Melee attacks add STR. Ranged attacks add WIS, and can't be made while you're in melee (p. 20)."}</Hint>
      <Hint>
        A natural 1 on an attack breaks the weapon. So does a power attack, a melee hit you choose to roll with double damage dice (p. 20).
      </Hint>
      <Row>
        {WEAPONS.map((w) => (
          <Action
            key={w.kind}
            off={!hasRoom(c, w.slots) && 'No free slot'}
            onPress={() => addItem(up, gear(`${w.kind} (${w.damage})`, w.slots))}
          >
            {`Add ${w.kind.toLowerCase()} (${w.damage}, ${slotWord(w.slots)})`}
          </Action>
        ))}
      </Row>
    </>
  );
}

const SLOT_OPTIONS = [1, 2, 3, 4].map((n) => ({ value: String(n), label: slotWord(n) }));
const aboutItem = (i: Item) => [i.armor && 'armor', slotWord(i.slots)].filter(Boolean).join(' · ');

/** Gear, with the slots it fills (p. 6): 10 + CON in all, wounds fill them from the top down. */
function GearList({ record: c, up, onlyWhatFits }: Pick<Props, 'record' | 'up'> & { onlyWhatFits: boolean }) {
  const [name, setName] = useState('');
  const [slots, setSlots] = useState(1);
  const [armor, setArmor] = useState(false);
  const max = slotCount(c.abilities.con);
  const used = slotsUsed(c.items, c.coins);
  const drop = droppedSlots(used, max, c.wounds);
  // Creation takes only what can be carried (p. 4). In play, loot can overflow, and the player picks what to drop.
  const full = onlyWhatFits ? !hasRoom(c, slots) : c.items.length >= MAX_ITEMS;
  const update = (change: (items: Item[]) => Item[]) => up((d) => void (d.items = change(d.items)));
  const handleAdd = () => {
    addItem(up, gear(name.trim(), slots, armor));
    setName('');
    setArmor(false);
  };
  const wounded = c.wounds > 0 ? ` (${c.wounds} filled with wounds)` : '';
  return (
    <>
      <Hint>{`Slots: ${used} of ${max}${wounded}. Each full ${COINS_PER_SLOT} coins takes a slot.`}</Hint>
      <ErrorNote>
        {drop > 0 &&
          `Drop gear worth ${slotWord(drop)}: ${c.wounds > 0 ? "wounded slots can't hold anything." : "it doesn't fit in your slots."}`}
      </ErrorNote>
      <Items label="Gear carried" items={c.items} name={(i) => i.name || 'gear'} update={update}>
        {(i) => <Hint>{aboutItem(i)}</Hint>}
      </Items>
      <Form action="Add item" off={!name.trim() ? 'Name an item' : full && 'No free slot'} onSubmit={handleAdd}>
        <Field label="New item" max={MAX_LINE} value={name} onChange={setName} />
        <Select visible label="Slots" value={String(slots)} options={SLOT_OPTIONS} onChange={(v) => setSlots(Number(v))} />
        <Check selected={armor} onChange={setArmor}>
          Armor piece
        </Check>
      </Form>
    </>
  );
}

function PackedGear({ record, up }: Props) {
  return <GearList record={record} up={up} onlyWhatFits />;
}
function Inventory({ record, up }: Props) {
  return <GearList record={record} up={up} onlyWhatFits={false} />;
}

/** Name and description, as the last step of the creator and the sheet both ask for them. */
function DetailFields({ field }: Pick<Props, 'field'>) {
  return (
    <>
      <Field {...field('name')} label="Name" />
      <Field {...field('description')} label="Description" area />
    </>
  );
}

function Finishing({ field }: Props) {
  return (
    <>
      <DetailFields field={field} />
      <Hint>The tables on pp. 54-59 have ideas for names and details.</Hint>
    </>
  );
}

const abilityRows = (c: Character) => ABILITIES.map((a) => ({ label: a.toUpperCase(), value: c.abilities[a] }));

function SoFar({ record: c }: Props) {
  return (
    <>
      <Facts
        rows={[
          ...abilityRows(c),
          { label: 'Hit points', value: c.hpMax || '–' },
          { label: 'Armor Class', value: armorClass(c.items) },
          { label: 'Slots', value: `${slotsUsed(c.items, c.coins)}/${slotCount(c.abilities.con)}` },
          { label: 'Coins', value: c.coins },
          { label: 'Careers', value: c.careers.join(' · ') || 'No careers yet' },
        ]}
      />
    </>
  );
}

function Who({ record: c }: Props) {
  return (
    <>
      <Facts
        rows={[
          { label: 'Level', value: `${c.level} ${LEVELS[c.level - 1]?.title ?? ''}` },
          { label: 'Careers', value: c.careers.join(', ') },
        ]}
      />
      {c.description && <Hint>{c.description}</Hint>}
    </>
  );
}

function Abilities({ record: c }: Props) {
  return (
    <>
      <Row className="scores">
        {ABILITIES.map((a) => (
          <Score key={a} label={`${a.toUpperCase()} ${ABILITY_NAMES[a]}`} value={c.abilities[a]} />
        ))}
      </Row>
      <Hint>
        {`Spell books per day: ${c.abilities.int} (INT). Companions and patron blessings: ${c.abilities.cha} (CHA). Item slots and wounds: 10 + CON.`}
      </Hint>
    </>
  );
}

function Vitals({ record: c, field, up }: Props) {
  const slots = slotCount(c.abilities.con);
  const dead = isDead(c);
  const next = LEVELS[c.level]?.xp; // undefined at level 10
  return (
    <>
      <Facts
        rows={[
          { label: 'Armor Class', value: armorClass(c.items) },
          { label: 'Slots used', value: `${slotsUsed(c.items, c.coins)} of ${slots}` },
        ]}
      />
      <Counter {...field('hp')} label="HP" className="counter--hp" max={c.hpMax} warn={c.hp === 0} note={`of ${c.hpMax}`} />
      <Counter {...field('wounds')} label="Wounds" className="counter--wounds" max={slots} warn={c.wounds > 0} note={`of ${slots}`} />
      <ErrorNote>
        {dead
          ? 'Every slot is filled with a wound: this character is dead (p. 6).'
          : c.hp === 0 && 'At 0 HP, each point of damage fills a slot with a wound, from the highest down (p. 6).'}
      </ErrorNote>
      <Row>
        <Action off={dead && 'Dead'} onPress={() => up((d) => void (d.hp = d.hpMax))}>
          Rest: HP to maximum
        </Action>
        <Action off={c.wounds === 0 && 'No wounds'} onPress={() => up((d) => void d.wounds--)}>
          Safe haven: heal a wound
        </Action>
      </Row>
      <Hint>Rest needs two watches of sleep and a meal the night before; a safe haven heals a wound too (p. 6).</Hint>
      <Row>
        <NumField {...field('xp')} label="XP" />
        <NumField {...field('coins')} label="Coins" />
      </Row>
      <Hint>
        {`${next === undefined ? 'Level 10 is the top.' : `Level ${c.level + 1} at ${next.toLocaleString('en-US')} XP.`} A coin of treasure brought back from a dangerous place is 1 XP (p. 6).`}
      </Hint>
    </>
  );
}

/** A level raises three different scores and rerolls hit points (p. 6). XP is never reset. */
function LevelUp({ record: c, act }: Props) {
  const [chosen, setChosen] = useState<Ability[]>([]);
  const open = raisable(c.abilities);
  // A score can reach 10 elsewhere while it is picked here.
  const picks = chosen.filter((a) => open.includes(a));
  const count = raiseCount(c.abilities);
  const go = (raised: readonly Ability[]) => {
    act(levelUp(c, raised));
    setChosen([]);
  };
  const handlePick = (a: Ability, on: boolean) =>
    setChosen(on ? (picks.length < count ? [...picks, a] : picks) : picks.filter((x) => x !== a));
  const raise = count
    ? `Add 1 to ${count === 1 ? 'one ability' : `${COUNT_WORDS[count]} different abilities`} (10 is the most) and reroll`
    : 'Every ability is already 10, so just reroll';
  return (
    <>
      <Hint>
        {`You have the XP for level ${c.level + 1}. ${raise} your hit points with ${c.level + 1}d6 (a total not above your last maximum adds 1 to it instead).`}
      </Hint>
      {ABILITIES.map((a) => (
        <Check key={a} selected={picks.includes(a)} disabled={!open.includes(a)} onChange={(on) => handlePick(a, on)}>
          {`${a.toUpperCase()} ${c.abilities[a]}`}
        </Check>
      ))}
      <Row>
        <Action off={picks.length !== count && `Pick ${COUNT_WORDS[count]}`} onPress={() => go(picks)}>
          Level up
        </Action>
        {count > 0 && <Action onPress={() => go(rollPicks(c.abilities))}>{`Pick ${COUNT_WORDS[count]} at random and level up`}</Action>}
      </Row>
    </>
  );
}

const KIND_OPTIONS = [
  { value: 'check' as const, label: 'Check' },
  { value: 'attack' as const, label: 'Attack' },
];
const EDGE_OPTIONS = [
  { value: '0', label: 'No advantage' },
  { value: '5', label: 'Advantage +5' },
  { value: '-5', label: 'Disadvantage −5' },
];

function Roller({ record: c, act }: Props) {
  const [kind, setKind] = useState<'check' | 'attack'>('check');
  const [ability, setAbility] = useState<Ability | 'none'>('str');
  const [edge, setEdge] = useState('0');
  const [difficulty, setDifficulty] = useState(DEFAULT_DIFFICULTY);
  const [ac, setAc] = useState(12);
  const [dice, setDice] = useState('d6');
  const abilities = [
    ...ABILITIES.map((a) => ({ value: a, label: `${a.toUpperCase()} ${c.abilities[a]}` })),
    { value: 'none' as const, label: 'No ability' },
  ];
  const handleCheck = () => {
    const attack = kind === 'attack';
    act(rollCheck(c, { ability, edge: Number(edge), attack, target: attack ? ac : checkTarget(difficulty) }));
  };
  return (
    <>
      <Form action="Roll d20" onSubmit={handleCheck}>
        <Select visible label="Roll type" value={kind} options={KIND_OPTIONS} onChange={setKind} />
        <Select visible label="Ability" value={ability} options={abilities} onChange={setAbility} />
        <Select visible label="Advantage" value={edge} options={EDGE_OPTIONS} onChange={setEdge} />
        {kind === 'check' ? (
          <NumField label="Difficulty (0-10)" value={difficulty} max={10} onChange={setDifficulty} />
        ) : (
          <NumField label="Target Armor Class" value={ac} max={30} onChange={setAc} />
        )}
      </Form>
      <Form action="Roll dice" onSubmit={() => act(freeRoll(dice))}>
        <Field label="Dice" value={dice} onChange={setDice} />
      </Form>
    </>
  );
}

function Details({ field }: Props) {
  return <DetailFields field={field} />;
}

function Notes({ field }: Props) {
  return <Field {...field('notes')} label="Notes" area />;
}
