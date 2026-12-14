import { useRef, useState, type ReactNode } from 'react';
import { Button, Counter, Field, Tab, TabList, TabPanel, TabPanels, Tabs } from '@dice-jar/browser';
import { check, damage, panicCheck, setHealth, setStress, setWounds, takeWound, takeStimpak, type Outcome } from '@/lib/actions';
import type { RollDoc } from '@dice-jar/firebase';
import { usePhone, useWide } from '@/lib/usePhone';
import { MAX_PROSE, allSkills, type Character } from '@/model/character';
import { armorPoints, atMaxWounds, classOf, damageReduction, isArmor, maxWounds, save, skillBonus, stat, weaponsIn } from '@/rules';
import { SAVES, STATS, type Save, type Stat } from '@/rules/data/classes';
import { PATCHES } from '@/rules/data/patches';
import { skillByName } from '@/rules/data/skills';
import { TRINKETS } from '@/rules/data/trinkets';
import { RollButton, type Up } from '@/ui';
import { LogText, Panel } from '@/ui/bits';
import { Icon } from '@/ui/Icon';
import { Monitor } from '@/ui/Monitor';
import { Dial } from './Dial';
import { Terminal, type Line } from './Terminal';

const KEEP = 8; // log lines on screen, as in the design
const LOW_HEALTH = 5; // the figure and the Health bar turn to alert at or below this: a look, not a rule

type Act = (o: Outcome, typed?: boolean) => void;

/** The live sheet: every panel at once on a wide screen, one section at a time on a phone. */
export function Sheet({
  c,
  up,
  characterId,
  rolls,
  onRoll,
}: {
  c: Character;
  up: Up;
  characterId: string;
  rolls: readonly RollDoc[] | undefined;
  onRoll: (label: string, detail: string, total: number) => void;
}) {
  const phone = usePhone();
  const [jolt, setJolt] = useState(0);
  const [local, setLocal] = useState<Line[]>(() => [{ id: 'seed', at: Date.now(), text: 'LINK ESTABLISHED. BIOMONITOR ONLINE.' }]);
  const [clearedAt, setClearedAt] = useState(0);
  const k = classOf(c);
  const dying = atMaxWounds(c);

  const seq = useRef(0); // ids for local lines: the list is capped, so its length can't tell them apart
  // A line only this sheet sees: an error, or a note like LOG CLEARED.
  const say = (text: string, alert: boolean) => {
    const id = `local-${seq.current++}`;
    setLocal((l) => [...l, { id, at: Date.now(), text, ...(alert && { alert }) }].slice(-KEEP));
  };
  // A plain button change shows on the sheet itself; a roll, a Wound and anything typed go to the crew log.
  const act: Act = (o, typed = false) => {
    if (o.error) return say(o.line, true);
    if (o.set) up((d) => void Object.assign(d, o.set));
    if (o.jolt) setJolt((j) => j + 1);
    if (typed || !o.quiet) onRoll(o.label, o.line, o.total);
  };
  const lines: Line[] = [
    ...(rolls ?? []).map((r) => ({
      id: r.id,
      at: r.createdAt,
      text: r.detail,
      ...(r.characterId !== characterId && { who: r.characterName.trim() || 'UNNAMED' }),
    })),
    ...local,
  ]
    .filter((l) => l.at >= clearedAt)
    .sort((a, b) => a.at - b.at)
    .slice(-KEEP);
  const clear = () => {
    setClearedAt(Date.now());
    say('LOG CLEARED.', false);
  };

  const mid = [k?.name.toUpperCase(), c.pronouns.trim().toUpperCase(), !phone && `HIGH SCORE ${c.highScore}`].filter(Boolean).join(' · ');
  const monitor = (
    <Monitor stress={c.stress} flat={dying} android={c.className === 'android'} jolt={jolt} mid={mid} size={phone ? 'phone' : 'sheet'}>
      <TraumaResponse c={c} />
    </Monitor>
  );
  const terminal = <Terminal c={c} lines={lines} run={act} say={say} clear={clear} />;
  const last = lines.at(-1);

  return (
    <>
      {phone ? (
        <div className="sheet" data-phone>
          {monitor}
          <StressPanel c={c} act={act} phone />
          <Tabs defaultValue="sheet" className="sheet__tabs">
            <TabList aria-label="Sheet sections">
              <Tab value="sheet">SHEET</Tab>
              <Tab value="skills">SKILLS</Tab>
              <Tab value="kit">KIT</Tab>
              <Tab value="log">LOG</Tab>
            </TabList>
            <TabPanels>
              <TabPanel value="sheet" className="sheet__stack">
                <Scores c={c} act={act} title="STATS" keys={STATS} />
                <Scores c={c} act={act} title="SAVES" keys={SAVES} />
                <BodyPanel c={c} act={act} />
              </TabPanel>
              <TabPanel value="skills" className="sheet__stack">
                <SkillsPanel c={c} />
              </TabPanel>
              <TabPanel value="kit" className="sheet__stack">
                <KitPanel c={c} act={act} phone />
              </TabPanel>
              <TabPanel value="log" className="sheet__stack">
                {terminal}
                <NotesPanel c={c} up={up} />
              </TabPanel>
            </TabPanels>
          </Tabs>
        </div>
      ) : (
        <div className="sheet">
          <div className="sheet__top">
            {monitor}
            <StressPanel c={c} act={act} phone={false} />
          </div>
          <Columns c={c} act={act} />
          <div className="sheet__bottom">
            {terminal}
            <NotesPanel c={c} up={up} />
          </div>
        </div>
      )}
      <div className="last-roll" role="status">
        <span className="last-roll__label">LAST ROLL</span>
        <span className="last-roll__line">{last && <LogText text={last.text} who={last.who} alert={last.alert} />}</span>
      </div>
    </>
  );
}

/** The panels in columns, balanced by hand so a short panel sits under its neighbour: three columns when wide, two otherwise. */
function Columns({ c, act }: { c: Character; act: Act }) {
  const wide = useWide();
  const stats = <Scores key="stats" c={c} act={act} title="STATS" keys={STATS} />;
  const saves = <Scores key="saves" c={c} act={act} title="SAVES" keys={SAVES} />;
  const body = <BodyPanel key="body" c={c} act={act} />;
  const kit = <KitPanel key="kit" c={c} act={act} phone={false} />;
  const skills = <SkillsPanel key="skills" c={c} />;
  // shortcut: panels move to new parents when the window crosses the wide breakpoint, so they remount and lose focus; upgrade if a panel gets state worth keeping.
  const columns = wide
    ? [[stats, saves], [body, skills], [kit]]
    : [
        [stats, saves, body],
        [kit, skills],
      ];
  return (
    <div className="sheet__grid">
      {columns.map((col) => (
        <div key={col[0]!.key} className="sheet__stack">
          {col}
        </div>
      ))}
    </div>
  );
}

/** Where a hint sends the player to type: a phone keeps the terminal on the LOG tab. */
const terminalAt = (phone: boolean) => (phone ? 'on the LOG tab' : 'in the terminal');

function StressPanel({ c, act, phone }: { c: Character; act: Act; phone: boolean }) {
  const hot = c.stress >= 15 || undefined;
  return (
    <Panel title="STRESS" code={`MIN ${c.minStress}`} className="stress">
      <div className="stress__row">
        {phone ? (
          <div className="cells" data-hot={hot} aria-hidden="true">
            {Array.from({ length: 20 }, (_, i) => (
              <span key={i} className="cells__cell" data-on={i < c.stress || undefined} />
            ))}
          </div>
        ) : (
          <Dial stress={c.stress} />
        )}
        <Counter
          className="counter--stress"
          label="Stress"
          value={c.stress}
          min={c.minStress}
          max={20}
          warn={!!hot}
          onChange={(v) => act(setStress(c, v))}
        />
      </div>
      <p className="dim">Minimum Stress: type MIN +1 or MIN -1 {terminalAt(phone)}.</p>
      <RollButton variant="panic" onPress={() => act(panicCheck(c))}>
        PANIC CHECK
      </RollButton>
    </Panel>
  );
}

function Scores({ c, act, title, keys }: { c: Character; act: Act; title: string; keys: readonly (Stat | Save)[] }) {
  return (
    <Panel title={title} code="ROLL UNDER">
      <ul className="scores">
        {keys.map((key) => {
          const target = (STATS as readonly string[]).includes(key) ? stat(c, key as Stat) : save(c, key as Save);
          return (
            <li key={key}>
              <Button className="score" onPress={() => act(check(c, key))}>
                <Icon name={key} size={32} />
                <span className="score__name">{key.toUpperCase()}</span>
                <span className="cells score__cells" aria-hidden="true">
                  {Array.from({ length: 10 }, (_, i) => (
                    <span key={i} className="cells__cell" data-on={i < Math.round(target / 10) || undefined} />
                  ))}
                </span>
                <span className="score__target">{target}</span>
              </Button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function BodyPanel({ c, act }: { c: Character; act: Act }) {
  const max = maxWounds(c);
  const alert = c.health <= LOW_HEALTH || atMaxWounds(c) || undefined;
  const dr = damageReduction(c.gear);
  return (
    <Panel title="BODY" code="SCAN" className="body">
      <div className="body__row">
        <div className="body__scan" data-alert={alert}>
          <Icon name="figure" size={66} />
          <span className="body__line" aria-hidden="true" />
        </div>
        <div className="body__facts">
          <div className="cells body__health" data-alert={alert} aria-hidden="true">
            {Array.from({ length: Math.min(c.healthMax, 30) }, (_, i) => (
              <span key={i} className="cells__cell" data-on={i < c.health || undefined} />
            ))}
          </div>
          <p className="body__wounds">
            WOUNDS{' '}
            {Array.from({ length: max }, (_, i) => (
              <span key={i} className="body__skull" data-taken={i < c.wounds || undefined}>
                <Icon name="skull" size={28} />
              </span>
            ))}
          </p>
          <p>
            ARMOR POINTS <span className="live">{armorPoints(c.gear)}</span>
          </p>
          {dr > 0 && (
            <p>
              DAMAGE REDUCTION <span className="live">{dr}</span>
            </p>
          )}
          <p>
            CONDITIONS <span className="live">{c.conditions.trim().toUpperCase() || 'NONE'}</span>
          </p>
          {c.injuries.length > 0 && (
            <ul className="body__injuries" aria-label="Injuries">
              {c.injuries.map((i, n) => (
                <li key={n}>{i}</li>
              ))}
            </ul>
          )}
          {atMaxWounds(c) && <p className="warn">DEATH SAVE</p>}
        </div>
      </div>
      <Counter label="Health" value={c.health} max={c.healthMax} showMax warn={!!alert} onChange={(v) => act(setHealth(c, v))} />
      <Counter
        label="Wounds"
        value={c.wounds}
        max={max}
        showMax
        warn={atMaxWounds(c)}
        onChange={(v) => act(v > c.wounds ? takeWound(c) : setWounds(c, v))}
      />
    </Panel>
  );
}

/** The class's Trauma Response (PSG p. 4, step 6), under the heart monitor. */
function TraumaResponse({ c }: { c: Character }) {
  const k = classOf(c);
  if (!k) return null;
  return (
    <div className="trauma">
      <Icon name="trauma" size={52} />
      <div>
        <p className="dim">TRAUMA RESPONSE · TRIGGER: {k.trigger}</p>
        <p>{k.trauma}</p>
      </div>
    </div>
  );
}

function KitPanel({ c, act, phone }: { c: Character; act: Act; phone: boolean }) {
  const items = c.gear;
  const weapons = weaponsIn(items);
  const armor = items.find(isArmor);
  const dr = damageReduction(items);
  const used = new Set([armor, ...weapons.map((w) => w.item)]);
  const credits = String(Math.max(0, c.credits)).padStart(6, '0');
  const zeros = /^0*/.exec(credits)![0].slice(0, 5);
  return (
    <Panel title="KIT" code={`${items.length + (c.stimpaks > 0 ? 1 : 0)} ITEMS`}>
      <div className="kit">
        {weapons.map((w) => (
          <Button key={w.item} className="kit__tile" onPress={() => act(damage(w))}>
            <Icon name={w.dmg === '1d5' ? 'knife' : 'rifle'} size={64} />
            <span>{w.name.toUpperCase()}</span>
            <span className="live">{w.dmg.toUpperCase()}</span>
          </Button>
        ))}
        {armor && (
          <div className="kit__tile">
            <Icon name="armor" size={60} />
            <span>{armor.replace(/ \(AP \d+\)/, '').toUpperCase()}</span>
            <span className="live">
              AP {armorPoints(items)}
              {dr > 0 && ` · DR ${dr}`}
            </span>
          </div>
        )}
        {c.stimpaks > 0 && (
          <Button className="kit__tile" onPress={() => act(takeStimpak(c))}>
            <Icon name="stimpak" size={64} />
            <span>STIMPAK</span>
            <span className="live">x{c.stimpaks}</span>
          </Button>
        )}
      </div>
      {items.some((i) => !used.has(i)) && (
        <ul className="kit__other">
          {items
            .filter((i) => !used.has(i))
            .map((i, n) => (
              <li key={n}>{i}</li>
            ))}
        </ul>
      )}
      <p className="dim">Type ADD or DROP {terminalAt(phone)} to change the kit. ADD STIMPAK 2 adds Stimpaks.</p>
      <dl className="facts">
        <div>
          <dt className="dim">TRINKET</dt>
          <dd>{c.trinket >= 0 ? TRINKETS[c.trinket] : '--'}</dd>
        </div>
        <div>
          <dt className="dim">PATCH</dt>
          <dd>{c.patch >= 0 ? PATCHES[c.patch] : '--'}</dd>
        </div>
      </dl>
      <p className="credits">
        <span className="dim">CREDITS</span>
        <span className="credits__value">
          <span className="credits__zeros">{zeros}</span>
          {credits.slice(zeros.length)}
        </span>
      </p>
    </Panel>
  );
}

function SkillsPanel({ c }: { c: Character }) {
  const owned = allSkills(c);
  // A skill sits under the first owned skill it needs, as on the sheet.
  const parent = (name: string) => skillByName(name)?.from.find((f) => owned.includes(f));
  const tree = (name: string): ReactNode => {
    const kids = owned.filter((o) => parent(o) === name);
    const s = skillByName(name);
    return (
      <li key={name}>
        <div className="skill">
          <span className="skill__pips" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <span key={n} className="skill__pip" data-on={(s && n <= s.rank) || undefined} />
            ))}
          </span>
          <span className="skill__name">{name.toUpperCase()}</span>
          <span className="live">+{skillBonus(name)}</span>
        </div>
        {kids.length > 0 && <ul className="skills skills--under">{kids.map(tree)}</ul>}
      </li>
    );
  };
  return (
    <Panel title="SKILLS">
      {owned.length ? <ul className="skills">{owned.filter((o) => !parent(o)).map(tree)}</ul> : <p className="dim">No skills.</p>}
    </Panel>
  );
}

function NotesPanel({ c, up }: { c: Character; up: Up }) {
  return (
    <Panel title="NOTES">
      <Field
        label="Personal notes"
        area
        className="field--ruled"
        max={MAX_PROSE}
        value={c.notes}
        onChange={(v) => up((d) => void (d.notes = v))}
      />
      <Field label="Conditions" max={MAX_PROSE} value={c.conditions} onChange={(v) => up((d) => void (d.conditions = v))} />
      <Counter label="High Score" value={c.highScore} max={999} onChange={(v) => up((d) => void (d.highScore = v))} />
      {/* shortcut: the app has no game clock, so the player lowers the dose count when 24 hours have passed; upgrade if the sheet tracks time. */}
      <Counter label="Stimpak doses in 24 hours" value={c.doses} max={99} onChange={(v) => up((d) => void (d.doses = v))} />
    </Panel>
  );
}
