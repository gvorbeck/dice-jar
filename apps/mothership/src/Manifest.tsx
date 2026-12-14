import { useState } from 'react';
import { Button, Counter, Field, Select } from '@dice-jar/browser';
import { hitShip, shipCheck } from '@/lib/actions';
import { MAX_LINE, MAX_PROSE } from '@/model/character';
import { MAX_LIST, type Ship } from '@/model/ship';
import { SHIP_WEAPONS, UPGRADES } from '@/rules/data/ships';
import {
  battle,
  designation,
  install,
  mdmgDealt,
  megadamageEffects,
  rollStartingRepairs,
  uninstall,
  upgradeByName,
  weaponsOffline,
} from '@/rules/ships';
import { RollButton, type Up } from '@/ui';
import { LogText, Panel } from '@/ui/bits';

// The Ship Manifest (Shipbreaker's Toolkit pp. 4-5, 42), as panels like the character sheet's. Every page cite is that book's.

type Roll = (label: string, detail: string, total: number) => void;
type Said = { line: string; label: string; total: number; error?: true };
type Props = { s: Ship; up: Up<Ship> };

const two = (n: number) => String(n).padStart(2, '0');
/** Keys that stay with an entry when another is removed: its text and which repeat of that text it is. */
const keyed = (items: readonly string[]) => items.map((x, i) => ({ x, i, key: `${x}#${items.slice(0, i).filter((y) => y === x).length}` }));

export function Manifest({ s, up, onRoll }: Props & { onRoll: Roll }) {
  const [last, setLast] = useState<Said>();
  // A roll goes to the crew log; an error stays on this page.
  const say = (o: Said) => {
    setLast(o);
    if (!o.error) onRoll(o.label, o.line, o.total);
  };
  return (
    <>
      <div className="manifest">
        <ManifestPanel s={s} up={up} />
        <StatsPanel s={s} up={up} say={say} />
        <DamagePanel s={s} up={up} say={say} />
        <WeaponsPanel s={s} up={up} />
        <UpgradesPanel s={s} up={up} />
        <SuppliesPanel s={s} up={up} />
        <RepairsPanel s={s} up={up} say={say} />
        <Panel title="CARGO">
          <Lines label="Small craft" items={s.craft} change={(fn) => up((d) => fn(d.craft))} />
          <Lines label="Cargo" items={s.cargo} change={(fn) => up((d) => fn(d.cargo))} />
        </Panel>
        <Panel title="NOTES">
          <Field
            label="Notes"
            area
            className="field--ruled"
            max={MAX_PROSE}
            value={s.notes}
            onChange={(v) => up((d) => void (d.notes = v))}
          />
        </Panel>
      </div>
      <div className="last-roll" role="status">
        <span className="last-roll__label">LAST ROLL</span>
        <span className="last-roll__line">{last && <LogText text={last.line} alert={last.error} />}</span>
      </div>
    </>
  );
}

function ManifestPanel({ s, up }: Props) {
  const text = (label: string, key: 'name' | 'captain' | 'make' | 'model' | 'type') => (
    <Field label={label} max={MAX_LINE} value={s[key]} onChange={(v) => up((d) => void (d[key] = v))} />
  );
  return (
    <Panel title="MANIFEST" code={designation(s)}>
      {text('Ship Identifier', 'name')}
      {text('Captain', 'captain')}
      {text('Make', 'make')}
      {text('Model', 'model')}
      {text('Type', 'type')}
      <Counter label="Jump" value={s.jump} max={9} onChange={(v) => up((d) => void (d.jump = v))} />
      <Counter label="Class" value={s.shipClass} max={9} onChange={(v) => up((d) => void (d.shipClass = v))} />
      {/* p. 4: turning it off is illegal, or highly suspect, in most systems. */}
      <Button aria-pressed={s.transponder} onPress={() => up((d) => void (d.transponder = !d.transponder))}>
        TRANSPONDER {s.transponder ? 'ON' : 'OFF'}
      </Button>
    </Panel>
  );
}

function StatsPanel({ s, up, say }: Props & { say: (o: Said) => void }) {
  const stats = [
    ['thrusters', s.thrusters],
    ['battle', battle(s)],
    ['systems', s.systems],
  ] as const;
  const set = (key: 'thrusters' | 'battleBase' | 'systems' | 'fighters') => (v: number) => up((d) => void (d[key] = v));
  return (
    <Panel title="STATS & SAVES" code="ROLL UNDER">
      <ul className="scores">
        {stats.map(([key, target]) => (
          <li key={key}>
            <Button className="score score--ship" onPress={() => say(shipCheck(s, key))}>
              <span className="score__name">{key.toUpperCase()}</span>
              <span className="score__target">{target}</span>
            </Button>
          </li>
        ))}
      </ul>
      <p className="dim">A failure gives everyone aboard 1 Stress (p. 6). Battle adds weapons and Fighters to its base (p. 29).</p>
      <Counter label="Thrusters" value={s.thrusters} max={99} onChange={set('thrusters')} />
      <Counter label="Battle base" value={s.battleBase} max={99} onChange={set('battleBase')} />
      <Counter label="Systems" value={s.systems} max={99} onChange={set('systems')} />
      <Counter label="Fighters" note="+1 Battle each, up to +10" value={s.fighters} max={99} onChange={set('fighters')} />
    </Panel>
  );
}

function DamagePanel({ s, up, say }: Props & { say: (o: Said) => void }) {
  const [hit, setHit] = useState(1);
  const effects = megadamageEffects(s);
  const take = () => {
    const o = hitShip(s, hit);
    up((d) => void Object.assign(d, o.set));
    say(o);
  };
  return (
    <Panel title="MEGADAMAGE" code={`MDMG ${two(s.megadamage)}`}>
      <Counter
        label="Megadamage"
        value={s.megadamage}
        max={9}
        warn={s.megadamage > 0}
        onChange={(v) => up((d) => void (d.megadamage = v))}
      />
      <Counter label="Hull" value={s.hull} max={s.hullMax} showMax onChange={(v) => up((d) => void (d.hull = v))} />
      <Counter
        label="Maximum Hull"
        value={s.hullMax}
        max={9}
        onChange={(v) =>
          up((d) => {
            d.hullMax = v;
            d.hull = Math.min(d.hull, v);
          })
        }
      />
      <div className="hit">
        <Counter label="Incoming MDMG" value={hit} min={1} max={9} onChange={setHit} />
        <RollButton variant="panic" onPress={take}>
          TAKE HIT
        </RollButton>
      </div>
      {effects.length ? (
        <ol className="effects" aria-label="Megadamage effects">
          {effects.map((e, i) => (
            <li key={e.name} className="effects__item">
              <span className="warn">
                {two(i + 1)} {e.name.toUpperCase()}.
              </span>{' '}
              {e.text}
            </li>
          ))}
        </ol>
      ) : (
        <p className="live">00 ALL SYSTEMS NORMAL.</p>
      )}
      <p>
        A HIT DEALS <span className="live">{mdmgDealt(s).toUpperCase() || 'NO'} MDMG</span>
      </p>
      <Select
        label="Base MDMG"
        visible
        hint="What a hit deals once an offensive weapon is mounted (p. 14)."
        value={s.mdmgBase}
        options={[
          { value: '1', label: '1' },
          { value: '1d5', label: '1d5' },
          { value: '1d10', label: '1d10' },
        ]}
        onChange={(v) => up((d) => void (d.mdmgBase = v))}
      />
    </Panel>
  );
}

function WeaponsPanel({ s, up }: Props) {
  const [pick, setPick] = useState(SHIP_WEAPONS[0]!.name);
  const full = s.weapons.length >= Math.min(s.hardpointsMax, MAX_LIST);
  return (
    <Panel title="WEAPONS" code={`${s.weapons.length}/${s.hardpointsMax} HARDPOINTS`}>
      {weaponsOffline(s) && <p className="warn">WEAPONS OFFLINE: BATTLE CHECKS FAIL.</p>}
      <Fitted
        label="Mounted weapons"
        items={s.weapons}
        about={(w) => {
          const b = SHIP_WEAPONS.find((x) => x.name === w);
          return b && `+${b.bonus} Battle. ${b.text}`;
        }}
        remove={(i) => up((d) => void d.weapons.splice(i, 1))}
      />
      <div className="row">
        <Select
          label="Weapon to mount"
          value={pick}
          options={SHIP_WEAPONS.map((w) => ({ value: w.name, label: w.name }))}
          onChange={setPick}
        />
        <Button disabled={full} onPress={() => up((d) => void d.weapons.push(pick))}>
          MOUNT
        </Button>
      </div>
      <Counter label="Hardpoints" value={s.hardpointsMax} max={99} onChange={(v) => up((d) => void (d.hardpointsMax = v))} />
    </Panel>
  );
}

function UpgradesPanel({ s, up }: Props) {
  const [pick, setPick] = useState(UPGRADES[0]!.name);
  const group = (major: boolean) => ({
    label: major ? 'Major' : 'Minor',
    options: UPGRADES.filter((u) => u.major === major).map((u) => ({ value: u.name, label: u.name })),
  });
  return (
    <Panel title="UPGRADES" code={`${s.upgrades.length}/${s.upgradesMax}`}>
      <Fitted
        label="Installed upgrades"
        items={s.upgrades}
        about={(u) => upgradeByName(u)?.text}
        remove={(i) => up((d) => uninstall(d, i))}
      />
      <div className="row">
        <Select label="Upgrade to install" value={pick} groups={[group(false), group(true)]} onChange={setPick} />
        <Button disabled={s.upgrades.length >= Math.min(s.upgradesMax, MAX_LIST)} onPress={() => up((d) => install(d, pick))}>
          INSTALL
        </Button>
      </div>
      <p className="dim">An upgrade changes the manifest once, when it is installed (p. 28).</p>
      <Counter label="Upgrade slots" value={s.upgradesMax} max={99} onChange={(v) => up((d) => void (d.upgradesMax = v))} />
    </Panel>
  );
}

function SuppliesPanel({ s, up }: Props) {
  type Key = 'fuel' | 'fuelMax' | 'warpCores' | 'crew' | 'crewMax' | 'cryopods' | 'escapePods' | 'oxygen';
  // A maximum that goes down takes the current value down with it, as Maximum Hull does.
  const count = (label: string, key: Key, max: number, showMax = false, current?: 'fuel' | 'crew') => (
    <Counter
      label={label}
      value={s[key]}
      max={max}
      showMax={showMax}
      onChange={(v) =>
        up((d) => {
          d[key] = v;
          if (current) d[current] = Math.min(d[current], v);
        })
      }
    />
  );
  return (
    <Panel title="SUPPLIES">
      {count('Fuel', 'fuel', s.fuelMax, true)}
      {count('Maximum Fuel', 'fuelMax', 999, false, 'fuel')}
      {count('Warp Cores', 'warpCores', 99)}
      {count('Crew', 'crew', s.crewMax, true)}
      {count('Crew Capacity', 'crewMax', 9999, false, 'crew')}
      {count('Cryopods', 'cryopods', 9999)}
      {count('Escape Pods', 'escapePods', 999)}
      {s.oxygen < 0 ? (
        <p>
          LIFE SUPPORT <span className="live">ONLINE</span>
        </p>
      ) : (
        <>
          {count('O2 Remaining', 'oxygen', 99_999)}
          <Button onPress={() => up((d) => void (d.oxygen = -1))}>LIFE SUPPORT RESTORED</Button>
        </>
      )}
    </Panel>
  );
}

function RepairsPanel({ s, up, say }: Props & { say: (o: Said) => void }) {
  const roll = () => {
    const issues = rollStartingRepairs();
    up((d) => {
      for (const r of issues) (r.major ? d.repairsMajor : d.repairsMinor).push(r.text);
    });
    say({ line: `STARTING REPAIRS: ${issues.length} MAINTENANCE ISSUES.`, label: 'REPAIRS', total: issues.length });
  };
  return (
    <Panel title="REPAIRS">
      <Lines label="Minor repairs" items={s.repairsMinor} change={(fn) => up((d) => fn(d.repairsMinor))} />
      <Lines label="Major repairs" items={s.repairsMajor} change={(fn) => up((d) => fn(d.repairsMajor))} />
      <Button disabled={s.repairsMinor.length + s.repairsMajor.length > 0} onPress={roll}>
        ROLL STARTING REPAIRS
      </Button>
      <p className="dim">A newly acquired ship starts with 1d5+1 issues from the Maintenance Issues table (p. 38).</p>
    </Panel>
  );
}

/** A list of fitted weapons, upgrades or free lines, each with what the book says it does when it says. */
function Fitted({
  label,
  items,
  about,
  remove,
}: {
  label: string;
  items: readonly string[];
  about?: (name: string) => string | undefined;
  remove: (i: number) => void;
}) {
  if (!items.length) return null;
  return (
    <ul className="fitted" aria-label={label}>
      {keyed(items).map(({ x, i, key }) => (
        <li key={key} className="fitted__item">
          <span>
            {x}
            {about?.(x) && <span className="dim fitted__about">{about(x)}</span>}
          </span>
          <Button variant="link" aria-label={`Remove ${x}`} onPress={() => remove(i)}>
            REMOVE
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** A list of free lines, such as cargo, with a box to add one. */
function Lines({ label, items, change }: { label: string; items: readonly string[]; change: (fn: (list: string[]) => void) => void }) {
  const [text, setText] = useState('');
  const add = () => {
    change((l) => void l.push(text.trim()));
    setText('');
  };
  return (
    <div className="lines">
      <div className="row lines__add">
        <Field label={label} max={MAX_LINE} value={text} onChange={setText} />
        <Button aria-label={`Add to ${label}`} disabled={!text.trim() || items.length >= MAX_LIST} onPress={add}>
          ADD
        </Button>
      </div>
      <Fitted label={label} items={items} remove={(i) => change((l) => void l.splice(i, 1))} />
    </div>
  );
}
