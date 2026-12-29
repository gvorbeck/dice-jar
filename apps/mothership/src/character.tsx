import { Check, Counter, ErrorNote, Field, Hint } from '@dice-jar/browser';
import { Action, Facts, Picks, Row, Score, defineView, type Fact, type SectionProps } from '@dice-jar/app';
import { check, setHealth, takeWound } from '@/lib/actions';
import { MAX_LINE, allSkills, isBlank, isCreated, newCharacter, schema, summary, type Character } from '@/model/character';
import {
  armorPoints,
  atMaxWounds,
  classOf,
  classSkills,
  damageReduction,
  gearFrom,
  isOpen,
  leftToPick,
  LOADOUT_ROWS,
  loadoutItems,
  maxWounds,
  pickClass,
  rollCredits,
  rollD100Row,
  rollD10Row,
  rollHealth,
  rollSaves,
  rollStats,
  save,
  skillsOfRank,
  stat,
  stimpaksIn,
  takeHealth,
  togglePick,
} from '@/rules';
import { CLASSES, SAVES, STATS } from '@/rules/data/classes';
import { PATCHES } from '@/rules/data/patches';
import { BONUS, RANK_NAMES, type Rank } from '@/rules/data/skills';
import { TRINKETS } from '@/rules/data/trinkets';
import { Kit } from './custom/Kit';
import { Skills } from './custom/Skills';
import { CrewTerminal } from './custom/Terminal';
import { Vitals } from './custom/Vitals';

type Props = SectionProps<Character>;
const LOW_HEALTH = 5; // a look, not a rule
const RANKS: readonly Rank[] = [1, 2, 3];
const hasClass = (c: Character) => !!classOf(c);

export default defineView({
  schema,
  empty: newCharacter,
  isBlank,
  name: { of: (c) => c.name, set: (c, name) => void (c.name = name), max: MAX_LINE },
  summary,
  create: {
    finish: 'Finish character',
    edit: 'Edit character',
    isDone: isCreated,
    done: (c) => void (c.created = true),
    // The order of the Player's Survival Guide, pp. 4-9.
    steps: [
      {
        id: 'rolls',
        title: 'Stats and Saves',
        source: 'PSG p. 4',
        tab: 'Stats',
        missing: (c) => !c.stats.strength && 'Roll your Stats and Saves',
        Body: RollStats,
      },
      {
        id: 'health',
        title: 'Health and Stress',
        source: 'PSG pp. 4-5',
        tab: 'Class',
        missing: (c) => !c.healthMax && 'Roll your Health',
        Body: RollHealth,
      },
      { id: 'class', title: 'Class', source: 'PSG p. 4', missing: (c) => !hasClass(c) && 'Select a class', Body: PickClass },
      {
        id: 'stat',
        title: 'One Stat',
        source: 'PSG p. 4',
        tab: 'Class',
        when: (c) => !!classOf(c)?.pick,
        missing: (c) => !c.pick && 'Select the Stat that your class changes',
        Body: PickStat,
      },
      {
        id: 'skills',
        title: 'Skills',
        source: 'PSG p. 5',
        missing: (c) => (!hasClass(c) || leftToPick(c).some((n) => n > 0)) && 'Choose your bonus Skills',
        Body: SkillPath,
      },
      ...RANKS.map((rank) => ({
        id: `rank-${rank}`,
        title: `${RANK_NAMES[rank]} +${BONUS[rank]}`,
        tab: 'Skills',
        when: hasClass,
        Body: ({ record, up }: Props) => <PickSkills record={record} up={up} rank={rank} />,
      })),
      {
        id: 'loadout',
        title: 'Loadout',
        source: 'PSG p. 7',
        tab: 'Gear',
        missing: (c) => c.loadout < 0 && 'Roll your Loadout',
        Body: RollLoadout,
      },
      {
        id: 'tables',
        title: 'Trinket, Patch, Credits',
        source: 'PSG pp. 6-9',
        tab: 'Gear',
        missing: (c) => !hasTables(c) && 'Roll your Trinket, Patch and Credits',
        Body: RollTables,
      },
      { id: 'identity', title: 'Identity', source: 'PSG p. 5', missing: (c) => !c.name.trim() && 'Enter a name', Body: Identity },
      { id: 'so-far', title: 'So far', tab: false, Body: SoFar },
    ],
  },
  sheet: [
    { id: 'vitals', title: 'Vitals', tab: false, Body: Vitals },
    { id: 'stats', title: 'Stats', source: 'Roll under', tab: 'Sheet', Body: Stats },
    { id: 'saves', title: 'Saves', source: 'Roll under', tab: 'Sheet', Body: Saves },
    { id: 'body', title: 'Body', source: 'Scan', tab: 'Sheet', Body },
    { id: 'skills', title: 'Skills', Body: Skills },
    { id: 'kit', title: 'Kit', Body: Kit },
    { id: 'terminal', title: 'Terminal', source: 'Crew roll log', tab: 'Log', Body: CrewTerminal },
    { id: 'notes', title: 'Notes', tab: 'Log', Body: Notes },
  ],
});

const shown = (n: number) => (n > 0 ? n : '--');
const hasTables = (c: Character) => c.trinket >= 0 && c.patch >= 0 && c.credits >= 0;

function RollStats({ record: c, up }: Props) {
  const handleRoll = () => {
    const rolled = { stats: rollStats(), saves: rollSaves() };
    up((d) => void Object.assign(d, rolled));
  };
  return (
    <>
      <Facts
        rows={[
          ...STATS.map((id) => ({ label: id, value: shown(c.stats[id]) })),
          ...SAVES.map((id) => ({ label: id, value: shown(c.saves[id]) })),
        ]}
      />
      <Action onPress={handleRoll}>{c.stats.strength ? 'Roll Stats and Saves again' : 'Roll Stats and Saves'}</Action>
      <Hint>Stats are 2d10+25 each and Saves 2d10+10. The class adds its own in the next step.</Hint>
    </>
  );
}

function RollHealth({ record: c, up }: Props) {
  const handleRoll = () => {
    const health = rollHealth();
    up((d) => void (d.healthMax = d.health = health));
  };
  return (
    <>
      <Facts rows={[{ label: 'Health', value: c.healthMax || 'Not rolled' }]} />
      <Action onPress={handleRoll}>{c.healthMax ? 'Roll Health again' : 'Roll Health'}</Action>
      <Hint>Health is 1d10+10. Max Wounds: {maxWounds(c)}. Stress and Minimum Stress start at 2.</Hint>
    </>
  );
}

const CLASS_OPTIONS = CLASSES.map((k) => ({ value: k.id, label: k.name, text: k.adjust }));

function PickClass({ record: c, up }: Props) {
  const cls = classOf(c);
  return (
    <>
      <Picks<Character['className']>
        label="Class"
        value={c.className}
        options={CLASS_OPTIONS}
        onChange={(id) => up((d) => pickClass(d, id))}
      />
      {cls && <Facts rows={[{ label: 'Trauma Response', value: cls.trauma }]} />}
    </>
  );
}

const STAT_OPTIONS = STATS.map((value) => ({ value, label: value }));

function PickStat({ record: c, field }: Props) {
  return (
    <>
      <Hint>{(classOf(c)?.pick ?? 0) > 0 ? '+5 to one Stat' : '-10 to one Stat'}</Hint>
      <Picks<Character['pick']> {...field('pick')} label="One Stat" options={STAT_OPTIONS} />
    </>
  );
}

function SkillPath({ record: c, up }: Props) {
  const cls = classOf(c);
  if (!cls) return <Hint>Select a class first.</Hint>;
  const [trained, expert, master] = leftToPick(c).map((n) => Math.max(0, n));
  const handlePath = (path: string) => up((d) => void Object.assign(d, { path: Number(path), skills: [] }));
  return (
    <>
      <Hint>
        {cls.skills.length
          ? `Your class gives: ${cls.skills.join(', ')}.`
          : 'Pick a Master Skill with its Expert and Trained prerequisites.'}
      </Hint>
      {cls.paths.length > 1 && (
        <Picks
          label="Skill path"
          value={String(c.path)}
          options={cls.paths.map((p, i) => ({ value: String(i), label: p.label }))}
          onChange={handlePath}
        />
      )}
      <Hint live>{`Left to pick: ${trained} Trained, ${expert} Expert, ${master} Master`}</Hint>
    </>
  );
}

/** The bonus skills of one rank. The skills of the class are not in the list, because they cannot go. */
function PickSkills({ record: c, up, rank }: Pick<Props, 'record' | 'up'> & { rank: Rank }) {
  const owned = allSkills(c);
  const skills = skillsOfRank(rank).filter((s) => !classSkills(c).includes(s.name));
  const left = Math.max(0, leftToPick(c)[rank - 1]!);
  const handleToggle = (name: string) => up((d) => void (d.skills = togglePick(d, name)));
  return skills.map((s) => {
    const has = c.skills.includes(s.name);
    const off = !has && (!isOpen(s.name, owned) || !left);
    return (
      <Check key={s.name} selected={has} disabled={off} onChange={() => handleToggle(s.name)}>
        {s.from.length ? `${s.name} (from ${s.from.join(', ')})` : s.name}
      </Check>
    );
  });
}

function RollLoadout({ record: c, up }: Props) {
  const items = loadoutItems(c);
  const handleRoll = () => {
    const loadout = rollD10Row();
    const rolled = loadoutItems({ ...c, loadout });
    up((d) => void Object.assign(d, { loadout, gear: gearFrom(rolled), stimpaks: stimpaksIn(rolled) }));
  };
  return (
    <>
      <Facts
        rows={[
          { label: 'd10', value: c.loadout < 0 ? '--' : c.loadout },
          { label: 'Armor points', value: items.length ? armorPoints(items) : '--' },
          // As many rows as the longest loadout has, so a roll never moves the page.
          ...Array.from({ length: LOADOUT_ROWS }, (_, i) => ({ label: `Item ${i + 1}`, value: items[i] ?? '--' })),
        ]}
      />
      <Action off={!hasClass(c) && 'Select a class first'} onPress={handleRoll}>
        {c.loadout < 0 ? 'Roll Loadout' : 'Roll Loadout again'}
      </Action>
    </>
  );
}

const ROLL_TABLE = { trinket: rollD100Row, patch: rollD100Row, credits: rollCredits };

function RollTables({ record: c, up }: Props) {
  const handleRoll = (...keys: (keyof typeof ROLL_TABLE)[]) => {
    const rolled = Object.fromEntries(keys.map((key) => [key, ROLL_TABLE[key]()]));
    up((d) => void Object.assign(d, rolled));
  };
  return (
    <>
      <Facts
        rows={[
          { label: 'Trinket (d100)', value: TRINKETS[c.trinket] ?? '--' },
          { label: 'Patch (d100)', value: PATCHES[c.patch] ?? '--' },
          { label: 'Credits (2d10 x 10)', value: c.credits < 0 ? '--' : `${c.credits}cr` },
        ]}
      />
      <Row>
        <Action onPress={() => handleRoll('trinket')}>Reroll trinket</Action>
        <Action onPress={() => handleRoll('patch')}>Reroll patch</Action>
        <Action onPress={() => handleRoll('credits')}>Reroll credits</Action>
      </Row>
      <Action onPress={() => handleRoll('trinket', 'patch', 'credits')}>
        {hasTables(c) ? 'Roll all again' : 'Roll Trinket, Patch, Credits'}
      </Action>
    </>
  );
}

function Identity({ field }: Props) {
  return (
    <>
      <Field {...field('name')} label="Name" />
      <Field {...field('pronouns')} label="Pronouns" />
      <Field {...field('notes')} label="Personal notes" area />
      <Hint>High Score starts at 0.</Hint>
    </>
  );
}

/** The character up to now, beside each step. */
function SoFar({ record: c }: Props) {
  const rows: Fact[] = [
    { label: 'Name', value: c.name.trim() || 'Unnamed' },
    { label: 'Class', value: classOf(c)?.name ?? 'No class' },
    ...STATS.map((id) => ({ label: id, value: shown(stat(c, id)) })),
    ...SAVES.map((id) => ({ label: id, value: shown(save(c, id)) })),
    { label: 'Health', value: shown(c.healthMax) },
    { label: 'Max Wounds', value: maxWounds(c) },
    { label: 'Stress', value: c.stress },
    { label: 'Skills', value: allSkills(c).join(', ') || 'None yet' },
  ];
  return <Facts rows={rows} />;
}

function Stats({ record: c, act }: Props) {
  return STATS.map((id) => <Score key={id} label={id} value={stat(c, id)} className={`score--${id}`} onRoll={() => act(check(c, id))} />);
}

function Saves({ record: c, act }: Props) {
  return SAVES.map((id) => <Score key={id} label={id} value={save(c, id)} className={`score--${id}`} onRoll={() => act(check(c, id))} />);
}

function Body({ record: c, field, act }: Props) {
  const max = maxWounds(c);
  const dr = damageReduction(c.gear);
  // A Wound is logged, and any other press is a plain change. Health at zero gives a Wound (p. 28.2).
  const handleHealth = (to: number) => (takeHealth(c, to).wounded ? act(setHealth(c, to)) : field('health').onChange(to));
  const handleWounds = (to: number) => (to > c.wounds ? act(takeWound(c)) : field('wounds').onChange(to));
  return (
    <>
      <Counter
        {...field('health')}
        label="Health"
        className="counter--health"
        max={c.healthMax}
        showMax
        warn={c.health <= LOW_HEALTH}
        onChange={handleHealth}
      />
      <Counter
        {...field('wounds')}
        label="Wounds"
        className="counter--wounds"
        max={max}
        showMax
        warn={atMaxWounds(c)}
        onChange={handleWounds}
      />
      <Facts
        rows={[
          { label: 'Armor points', value: armorPoints(c.gear) },
          ...(dr ? [{ label: 'Damage reduction', value: dr }] : []),
          { label: 'Conditions', value: c.conditions.trim() || 'None' },
          ...c.injuries.map((value, i) => ({ label: `Injury ${i + 1}`, value })),
        ]}
      />
      <ErrorNote>{atMaxWounds(c) && 'Death save'}</ErrorNote>
    </>
  );
}

function Notes({ field }: Props) {
  return (
    <>
      <Field {...field('notes')} label="Personal notes" area />
      <Field {...field('conditions')} label="Conditions" />
      <Counter {...field('highScore')} label="High Score" />
      {/* shortcut: the app has no game clock, so the player lowers the dose count when 24 hours have passed; upgrade if the sheet tracks time. */}
      <Counter {...field('doses')} label="Stimpak doses in 24 hours" />
    </>
  );
}
