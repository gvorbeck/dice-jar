import { useState } from 'react';
import { Check, Counter, ErrorNote, Field, Hint, Select } from '@dice-jar/browser';
import { Action, Facts, Form, Items, Score, defineView, type SectionProps } from '@dice-jar/app';
import { pad } from '@/lib/pad';
import { hitShip, setMegadamage, shipCheck } from '@/lib/actions';
import { MAX_LINE } from '@/model/character';
import { MAX_LIST, fromBook, newShip, schema, summary, type Ship } from '@/model/ship';
import { designation } from '@/rules/designation';
import { BOOK_SHIPS, SHIP_WEAPONS, UPGRADES } from '@/rules/data/ships';
import {
  battle,
  canInstall,
  install,
  losesAir,
  mdmgDealt,
  megadamageEffects,
  rollStartingRepairs,
  setUpgrades,
  upgradeByName,
  weaponsOffline,
} from '@/rules/ships';
import { ShipTerminal } from './custom/Terminal';
import { Scope } from './custom/Scope';

type Props = SectionProps<Ship>;

// Every page is of the Shipbreaker's Toolkit.
export default defineView({
  schema,
  starts: () => [
    { value: '', label: 'Blank manifest' },
    ...BOOK_SHIPS.map((b, i) => ({ value: String(i), label: `${b.type} (${b.make} ${b.model})` })),
  ],
  empty: (start) => {
    const book = start ? BOOK_SHIPS[Number(start)] : undefined;
    return book ? fromBook(book) : newShip();
  },
  isBlank: () => false,
  name: { of: (c) => c.name, set: (c, name) => void (c.name = name), max: MAX_LINE },
  summary,
  sheet: [
    { id: 'sensors', title: 'Sensors', tab: false, Body: ({ record }) => <Scope s={record} /> },
    { id: 'manifest', title: 'Manifest', source: 'Shipbreaker p. 4', Body: Manifest },
    { id: 'stats', title: 'Stats', source: 'Roll under', Body: Stats },
    { id: 'megadamage', title: 'Megadamage', source: 'Shipbreaker p. 35', Body: Megadamage },
    { id: 'weapons', title: 'Weapons', source: 'Shipbreaker p. 29', Body: Weapons },
    { id: 'upgrades', title: 'Upgrades', source: 'Shipbreaker p. 28', Body: Upgrades },
    { id: 'supplies', title: 'Supplies', Body: Supplies },
    { id: 'repairs', title: 'Repairs', source: 'Shipbreaker p. 38', Body: Repairs },
    { id: 'cargo', title: 'Cargo', Body: Cargo },
    { id: 'notes', title: 'Notes', Body: ({ field }) => <Field {...field('notes')} label="Notes" area /> },
    { id: 'terminal', title: 'Terminal', source: 'Crew roll log', Body: ShipTerminal },
  ],
});

function Manifest({ record, field }: Props) {
  return (
    <>
      <Facts rows={[{ label: 'Designation', value: designation(record) }]} />
      <Field {...field('captain')} label="Captain" />
      <Field {...field('make')} label="Make" />
      <Field {...field('model')} label="Model" />
      <Field {...field('type')} label="Type" />
      <Counter {...field('jump')} label="Jump" />
      <Counter {...field('shipClass')} label="Class" />
      <Check {...field('transponder')}>Transponder</Check>
    </>
  );
}

function Stats({ record: s, field, act }: Props) {
  return (
    <>
      <Score label="Thrusters" value={s.thrusters} onRoll={() => act(shipCheck(s, 'thrusters'))} />
      <Score label="Battle" value={battle(s)} onRoll={() => act(shipCheck(s, 'battle'))} />
      <Score label="Systems" value={s.systems} onRoll={() => act(shipCheck(s, 'systems'))} />
      <Hint>A failure gives everyone aboard 1 Stress (p. 6). Battle adds weapons and Fighters to its base (p. 29).</Hint>
      <Counter {...field('thrusters')} label="Thrusters" />
      <Counter {...field('battleBase')} label="Battle base" />
      <Counter {...field('systems')} label="Systems" />
      <Counter {...field('fighters')} label="Fighters" note="+1 Battle each, up to +10" />
    </>
  );
}

const MDMG_OPTIONS = (['1', '1d5', '1d10'] as const).map((value) => ({ value, label: value }));

function Megadamage({ record: s, field, up, act }: Props) {
  const [hit, setHit] = useState(1);
  const effects = megadamageEffects(s);
  // Life support that goes offline rolls the O2 left, so that press is logged. Any other one is a plain change.
  const handleMegadamage = (to: number) => (losesAir(s, to) ? act(setMegadamage(s, to)) : field('megadamage').onChange(to));
  const handleMax = (max: number) => up((d) => void Object.assign(d, { hullMax: max, hull: Math.min(d.hull, max) }));
  return (
    <>
      <Counter {...field('megadamage')} label="Megadamage" warn={s.megadamage > 0} onChange={handleMegadamage} />
      <Counter {...field('hull')} label="Hull" max={s.hullMax} showMax />
      <Counter {...field('hullMax')} label="Maximum Hull" onChange={handleMax} />
      <Form className="form--hit" action="Take hit" onSubmit={() => act(hitShip(s, hit))}>
        <Counter label="Incoming MDMG" value={hit} min={1} max={9} onChange={setHit} />
      </Form>
      {effects.length ? (
        <Facts rows={effects.map((e, i) => ({ label: `${pad(i + 1, 2)} ${e.name}`, value: e.text }))} />
      ) : (
        <Hint>00 All systems normal.</Hint>
      )}
      <Facts rows={[{ label: 'A hit deals', value: `${mdmgDealt(s) || 'No'} MDMG` }]} />
      <Select
        {...field('mdmgBase')}
        visible
        label="Base MDMG"
        hint="What a hit deals once an offensive weapon is mounted (p. 14)."
        options={MDMG_OPTIONS}
      />
    </>
  );
}

type ListKey = 'weapons' | 'craft' | 'cargo' | 'repairsMinor' | 'repairsMajor';
/** Changes one list of the manifest. The schema refuses a list that is too long. */
const updateOf =
  ({ up }: Pick<Props, 'up'>, key: ListKey) =>
  (change: (list: string[]) => string[]) =>
    up((d) => void (d[key] = change(d[key])));
const same = (line: string) => line;

const WEAPON_OPTIONS = SHIP_WEAPONS.map((w) => ({ value: w.name, label: w.name }));
const weaponText = (name: string) => {
  const weapon = SHIP_WEAPONS.find((w) => w.name === name);
  return weapon && <Hint>{`+${weapon.bonus} Battle. ${weapon.text}`}</Hint>;
};

function Weapons(props: Props) {
  const { record: s, field } = props;
  const [pick, setPick] = useState(SHIP_WEAPONS[0]!.name);
  const full = s.weapons.length >= Math.min(s.hardpointsMax, MAX_LIST);
  const update = updateOf(props, 'weapons');
  return (
    <>
      <ErrorNote>{weaponsOffline(s) && 'Weapons offline: Battle Checks fail.'}</ErrorNote>
      <Items label="Mounted weapons" items={s.weapons} name={same} update={update}>
        {weaponText}
      </Items>
      <Form action="Mount" off={full && 'No free Hardpoint'} onSubmit={() => update((list) => [...list, pick])}>
        <Select label="Weapon to mount" value={pick} options={WEAPON_OPTIONS} onChange={setPick} />
      </Form>
      <Counter {...field('hardpointsMax')} label="Hardpoints" note={`${s.weapons.length} in use`} />
    </>
  );
}

const UPGRADE_GROUPS = [false, true].map((major) => ({
  label: major ? 'Major' : 'Minor',
  options: UPGRADES.filter((u) => u.major === major).map((u) => ({ value: u.name, label: u.name })),
}));

function Upgrades({ record: s, field, up }: Props) {
  const [pick, setPick] = useState(UPGRADES[0]!.name);
  const full = s.upgrades.length >= Math.min(s.upgradesMax, MAX_LIST);
  const off = full ? 'No free slot' : !canInstall(s, pick) && 'The ship is at its limit';
  return (
    <>
      <Items
        label="Installed upgrades"
        items={s.upgrades}
        name={same}
        update={(change) => up((d) => setUpgrades(d, change(d.upgrades), s))}
      >
        {(name) => <Hint>{upgradeByName(name)?.text}</Hint>}
      </Items>
      <Form action="Install" off={off} onSubmit={() => up((d) => install(d, pick))}>
        <Select label="Upgrade to install" value={pick} groups={UPGRADE_GROUPS} onChange={setPick} />
      </Form>
      <Hint>An upgrade changes the manifest once, when it is installed (p. 28).</Hint>
      <Counter {...field('upgradesMax')} label="Upgrade slots" note={`${s.upgrades.length} in use`} />
    </>
  );
}

function Supplies({ record: s, field, up }: Props) {
  // A maximum that goes down takes the current value down with it.
  const handleFuelMax = (max: number) => up((d) => void Object.assign(d, { fuelMax: max, fuel: Math.min(d.fuel, max) }));
  const handleCrewMax = (max: number) => up((d) => void Object.assign(d, { crewMax: max, crew: Math.min(d.crew, max) }));
  return (
    <>
      <Counter {...field('fuel')} label="Fuel" max={s.fuelMax} showMax />
      <Counter {...field('fuelMax')} label="Maximum Fuel" onChange={handleFuelMax} />
      <Counter {...field('warpCores')} label="Warp Cores" />
      <Counter {...field('crew')} label="Crew" max={s.crewMax} showMax />
      <Counter {...field('crewMax')} label="Crew Capacity" onChange={handleCrewMax} />
      <Counter {...field('cryopods')} label="Cryopods" />
      <Counter {...field('escapePods')} label="Escape Pods" />
      {s.oxygen < 0 ? (
        <Facts rows={[{ label: 'Life support', value: 'Online' }]} />
      ) : (
        <>
          <Counter {...field('oxygen')} label="O2 Remaining" min={0} />
          <Action onPress={() => up((d) => void (d.oxygen = -1))}>Life support restored</Action>
        </>
      )}
    </>
  );
}

function Repairs(props: Props) {
  const { record: s, act } = props;
  const handleRoll = () => {
    const issues = rollStartingRepairs();
    act({
      label: 'REPAIRS',
      detail: `STARTING REPAIRS: ${issues.length} MAINTENANCE ISSUES.`,
      total: issues.length,
      change: (d) => issues.forEach((r) => (r.major ? d.repairsMajor : d.repairsMinor).push(r.text)),
    });
  };
  return (
    <>
      <Lines record={props.record} up={props.up} label="Minor repairs" list="repairsMinor" />
      <Lines record={props.record} up={props.up} label="Major repairs" list="repairsMajor" />
      <Action off={s.repairsMinor.length + s.repairsMajor.length > 0 && 'The ship has repairs'} onPress={handleRoll}>
        Roll starting repairs
      </Action>
      <Hint>A newly acquired ship starts with 1d5+1 issues from the Maintenance Issues table (p. 38).</Hint>
    </>
  );
}

function Cargo(props: Props) {
  return (
    <>
      <Lines record={props.record} up={props.up} label="Small craft" list="craft" />
      <Lines record={props.record} up={props.up} label="Cargo" list="cargo" />
    </>
  );
}

/** A list of free lines, with a box to add one. */
function Lines({ label, list, record, up }: Pick<Props, 'record' | 'up'> & { label: string; list: ListKey }) {
  const [text, setText] = useState('');
  const items = record[list];
  const update = updateOf({ up }, list);
  const off = items.length >= MAX_LIST ? 'The list is full' : !text.trim() && 'Enter a line';
  const handleAdd = () => {
    update((lines) => [...lines, text.trim()]);
    setText('');
  };
  return (
    <>
      <Form action={`Add to ${label}`} off={off} onSubmit={handleAdd}>
        <Field label={label} max={MAX_LINE} value={text} onChange={setText} />
      </Form>
      <Items label={label} items={items} name={same} update={update}>
        {() => null}
      </Items>
    </>
  );
}
