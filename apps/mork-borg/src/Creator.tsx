import { useState } from 'react';
import { MAX_ITEMS, missing, newCharacter, type Character, MAX_LINE } from '@/model/character';
import {
  ABILITIES,
  ABILITY_NAMES,
  CLASSLESS,
  omenDie,
  pastAnswers,
  pastItems,
  pastMax,
  pastTables,
  rollAbilities,
  rollGear,
  rollHp,
  rollName,
  rollOmens,
  rollPast,
  withPast,
  type Ability,
} from '@/rules';
import type { PastTable } from '@/rules/data/salt';
import { CLASSES } from '@/rules/data/classes';
import { ARMOR } from '@/rules/data/tables';
import { RollButton, Tiles, type Up } from '@/ui';
import { SectionTitle } from '@/ui/bits';
import { Check, Hint, Button, Field } from '@dice-jar/browser';
import { Abilities, ClassNotes } from './Abilities';
import { Inventory } from './Inventory';

const stats = (x: { silver: string; omens: string; hp: string }) => `${x.silver.replaceAll('*', '×')}s · ${x.omens} Omens · HP TOU+${x.hp}`;
const OPTIONS = [
  { id: '', name: CLASSLESS.name, flavor: 'The core rules, no class (p. 21).', stats: stats(CLASSLESS) },
  ...CLASSES.map((c) => ({ id: c.id, name: c.name, flavor: c.source, stats: stats(c) })),
];

/** One row of a table that none of the other answers already holds. */
const another = (t: PastTable, answers: readonly string[], k: number) => {
  let row: string;
  do row = rollPast({ ...t, count: 1 })[0]!;
  while (answers.some((a, j) => j !== k && a === row));
  return row;
};

/** Salt, Spit and Silver's tables for the class: roll them all, one at a time, or write your own. */
function Past({ c, up }: { c: Character; up: Up }) {
  const tables = pastTables(c.classId);
  const set = (t: PastTable, next: readonly string[]) => up((d) => void Object.assign(d, withPast(d, t, next, MAX_ITEMS)));
  return (
    <section aria-labelledby="past">
      <SectionTitle
        index="IV"
        id="past"
        kicker={`Salt, Spit and Silver pp. ${Math.min(...tables.map((t) => t.page))}-${Math.max(...tables.map((t) => t.page))}`}
      >
        Your past
      </SectionTitle>
      <p>Roll it all, roll one line again, or write your own.</p>
      <Button variant="ghost" onPress={() => up((d) => tables.forEach((t) => Object.assign(d, withPast(d, t, rollPast(t), MAX_ITEMS))))}>
        {c.background.length ? 'Roll it all again' : 'Roll your past'}
      </Button>
      <div className="past">
        {tables.map((t) => {
          const answers = pastAnswers(c.background, t);
          const put = (k: number, v: string) => set(t, Object.assign([...answers], { [k]: v }));
          return (
            <div key={t.label} className="past__table">
              {answers.map((a, k) => (
                <Field
                  key={k}
                  area
                  label={answers.length > 1 ? `${t.label} ${k + 1}` : t.label}
                  value={a}
                  max={pastMax(t)}
                  onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                  onChange={(v) => put(k, v)}
                  slot={
                    <RollButton
                      label={answers.length > 1 ? `${t.label} ${k + 1}` : t.label}
                      onRoll={() => put(k, another(t, answers, k))}
                    />
                  }
                />
              ))}
              <p className="dim small">{[t.item && 'goes in your gear', t.note, `p. ${t.page}`].filter(Boolean).join(' · ')}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Creation as the book has it (p. 21): a class if you like, abilities and hit points, equipment, a name if you wish. */
export function Creator({ c, up, onDone }: { c: Character; up: Up; onDone: () => void }) {
  const [best, setBest] = useState<Ability[]>([]);
  const issues = missing(c);
  const armor = ARMOR[c.armor]!;

  return (
    <>
      <h1 className="page-title">A new wretch</h1>
      <p className="lede">Everything here is rolled. It will not be fair.</p>

      <section aria-labelledby="class">
        <SectionTitle index="I" id="class" kicker="Optional (Barebones p. 21)">
          Choose a class
        </SectionTitle>
        <Hint>{OPTIONS.length - 1} classes: six from the Barebones Edition, four from Feretory, two from Heretic. Or none.</Hint>
        <Tiles
          label="Class"
          value={c.classId}
          options={OPTIONS}
          // Each class rolls its own abilities, hit points and gear, so changing it starts the character over. The name stays.
          onChange={(id) => up((d) => void Object.assign(d, newCharacter(id as Character['classId']), { name: d.name }))}
        />
        <ClassNotes classId={c.classId} />
      </section>

      <section aria-labelledby="flesh">
        <SectionTitle index="II" id="flesh" kicker="Barebones pp. 27, 29, 37">
          Roll your flesh
        </SectionTitle>
        {!c.classId && (
          <fieldset className="best">
            <legend className="micro-label">Without a class, two abilities roll 4d6 and drop the lowest</legend>
            {ABILITIES.map((a) => (
              <Check
                key={a}
                selected={best.includes(a)}
                disabled={!best.includes(a) && best.length >= 2}
                onChange={(on) => setBest((b) => (on ? [...b, a] : b.filter((x) => x !== a)))}
              >
                {ABILITY_NAMES[a]}
              </Check>
            ))}
          </fieldset>
        )}
        <Button
          variant="slab"
          onPress={() =>
            up((d) => {
              d.abilities = rollAbilities(d.classId, best);
              d.hp = d.hpMax = rollHp(d.classId, d.abilities.tou);
              d.omens = rollOmens(d.classId);
              // The gear's counts were rolled with the old Presence, so it is rolled again.
              Object.assign(d, { silver: 0, food: 0, items: [], features: [], armor: 0, armorTier: 0 });
            })
          }
        >
          {c.hpMax ? 'Roll again' : 'Roll abilities and hit points'}
        </Button>
        {c.hpMax > 0 && (
          <>
            <Abilities scores={c.abilities} />
            <p className="facts">
              <span>
                <span className="numeral-small">{c.hpMax}</span> HP
              </span>
              <span>
                <span className="numeral-small">{c.omens}</span> Omens
              </span>
            </p>
          </>
        )}
      </section>

      <section aria-labelledby="gear">
        <SectionTitle index="III" id="gear" kicker="Barebones pp. 21-23">
          What you own
        </SectionTitle>
        <Button
          variant="ghost"
          disabled={c.hpMax < 1}
          onPress={() =>
            up((d) => {
              const g = rollGear(d.classId, d.abilities.pre);
              if (omenDie(d.classId, g.features) !== omenDie(d.classId, d.features)) d.omens = rollOmens(d.classId, g.features); // Feretory p. 60
              Object.assign(d, {
                silver: g.silver,
                food: g.food,
                items: [...g.items, ...pastItems(d.classId, d.background)], // what the past put in your hands stays there
                armor: g.armor,
                armorTier: g.armor,
                features: g.features,
              });
            })
          }
        >
          {c.silver ? 'Roll again' : c.hpMax ? 'Roll your equipment' : 'Roll your abilities first'}
        </Button>
        {c.silver > 0 && (
          <>
            <p className="facts">
              <span>
                <span className="numeral-small">{c.silver}</span> silver
              </span>
              <span>
                {armor.name}
                {armor.reduce && ` (−${armor.reduce} damage)`}
              </span>
            </p>
            <ClassNotes classId={c.classId} features={c.features} />
            <Inventory c={c} up={up} />
          </>
        )}
      </section>

      {pastTables(c.classId).length > 0 && <Past c={c} up={up} />}

      <section aria-labelledby="name">
        <SectionTitle
          index={pastTables(c.classId).length > 0 ? 'V' : 'IV'}
          id="name"
          kicker="If you wish. It will not save you. (Barebones p. 21)"
        >
          Name it
        </SectionTitle>
        <Field
          max={MAX_LINE}
          label="Name"
          value={c.name}
          onChange={(v) => up((d) => void (d.name = v))}
          slot={<RollButton label="Name" onRoll={() => up((d) => void (d.name = rollName(d.classId)))} />}
        />
        <Hint>The Roll button draws from the names on p. 2, or the class's own in Salt, Spit and Silver.</Hint>
        {issues.length > 0 && (
          <ul className="warn">
            {issues.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
        <Button variant="slab" disabled={issues.length > 0} onPress={onDone}>
          Begin
        </Button>
      </section>
    </>
  );
}
