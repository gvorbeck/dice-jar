import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog, CopyButton, Field, Hint, NumField, Select, useJsonPicker, useLatest, useUndoToast } from '@dice-jar/browser';
import { Action, Facts, Form, Items, Picks, Row, type Section, type SectionProps } from '@dice-jar/app';
import { SkillPicker, TypeInput } from './custom/SkillPicker';
import { useLastStep } from '@/lib/lastStep';
import { exportJson } from '@/lib/savedAgent';
import { liveBefore, type Agent } from '@/model/agent';
import { DETAIL_FIELDS, MAX_LINE, MAX_NAME, type Character, type DetailKey } from '@/model/character';
import { importJson } from '@/model/greenagent';
import { followCharacter } from '@/model/live';
import { asciiSheet } from '@/model/sheet';
import { fileRows, skillText, statRows, tieRows } from '@/model/text';
import {
  CUSTOM_ID,
  CUSTOM_MAX_RATING,
  blocking,
  bondCount,
  customBudget,
  customLeft,
  derived,
  duplicatesKit,
  featureOf,
  plural,
  professionOf,
  skillsOf,
  slotsOf,
  sum,
  validate,
  veteransOf,
  type Alt,
  type Slot,
  type StepId,
} from '@/rules';
import {
  PACKAGES,
  POINT_BUY_TOTAL,
  SAMPLE_BONDS,
  STATS,
  STAT_NAMES,
  STAT_SETS,
  UNNATURAL_DISORDERS,
  VETERANS,
  type Stat,
} from '@/rules/data/creation';
import { GROUP_LABEL, POSTINGS, PROFESSIONS, type Group } from '@/rules/data/professions';
import {
  BONUS_PICKS,
  BONUS_POINTS,
  MAX_CREATION_SKILL,
  TYPED_SKILLS,
  TYPE_SUGGESTIONS,
  baseRating,
  familyOf,
  typeOf,
} from '@/rules/data/skills';
import {
  canRollDetail,
  chooseAlt,
  rollDetail,
  rollMotivation,
  rollStats,
  setLine,
  setPackage,
  setProfession,
  setStatSet,
  setVeterans,
} from '@/rules/edit';

type Props = SectionProps<Agent>;
type Edit = (change: (c: Character) => void) => void;

type Bare = Pick<Props, 'record' | 'up'>;

/** A change of the character. The live sheet follows it. */
const editing =
  ({ up }: Pick<Props, 'up'>): Edit =>
  (change) =>
    up((d) => {
      const before = structuredClone(d.character);
      change(d.character);
      d.live = followCharacter(d.live, before, d.character);
    });

/** Undo of a change that can cut HP, SAN or Bonds. Later edits of other fields stay, and so does a hit from Discord. */
const puttingBack =
  ({ up }: Pick<Props, 'up'>, before: Agent, fields: Partial<Character> = before.character) =>
  () =>
    up((d) => {
      const now = structuredClone(d);
      Object.assign(d.character, structuredClone(fields));
      d.live = liveBefore(before, now, d.character);
    });

const TAB = { stats: 'Statistics', profession: 'Profession', bonds: 'Bonds', details: 'Details' } as const satisfies Record<StepId, string>;
const issuesOf = (a: Agent, step: StepId) => validate(a.character).filter((i) => i.step === step);
/** What a step still needs. It is the last section of the step, and it goes when the step is complete. */
const openItems = (step: StepId): Section<Agent> => ({
  id: `${step}-open`,
  title: `${TAB[step]}: open items`,
  tab: TAB[step],
  when: (a) => issuesOf(a, step).length > 0,
  missing: (a) =>
    blocking(issuesOf(a, step))
      .map((i) => i.msg.replace(/\.$/, ''))
      .join('. '),
  Body: ({ record }) => issuesOf(record, step).map((i) => <Hint key={i.msg}>{i.msg}</Hint>),
});

// ---- Statistics
const METHODS = [
  { value: 'roll', label: 'Roll 4D6, drop lowest' },
  { value: 'points', label: `Divide ${POINT_BUY_TOTAL} points` },
  { value: 'set', label: 'Assignable set' },
] as const;
const same = (a: Character['stats'], b: Character['stats']) => STATS.every((s) => a[s] === b[s]);

function Scores(props: Props) {
  const c = props.record.character;
  const edit = editing(props);
  // The Agent before the last rolls. Any other change of the scores ends the chance to undo.
  const [rolled, setRolled] = useState<{ before: Agent; now: Character['stats'] }>();
  const start = rolled && same(rolled.now, c.stats) ? rolled.before : undefined;
  const before = start?.character.stats;
  const handleRoll = () => {
    const now = rollStats();
    setRolled({ before: start ?? props.record, now });
    edit((d) => void (d.stats = { ...now }));
  };
  return (
    <>
      <Picks label="Method" value={c.statMethod} onChange={(v) => edit((d) => void (d.statMethod = v))} options={METHODS} />
      {c.statMethod === 'roll' && (
        <Row>
          <Action onPress={handleRoll}>Roll six scores</Action>
          {start && <Action onPress={puttingBack(props, start, { stats: start.character.stats })}>Undo roll</Action>}
        </Row>
      )}
      {c.statMethod === 'set' && (
        <Row>
          {STAT_SETS.map((s) => (
            <Action key={s.id} onPress={() => edit((d) => setStatSet(d, s.id))}>
              {`${s.name} (${s.values.join('/')})${c.statSet === s.id ? ', chosen' : ''}`}
            </Action>
          ))}
        </Row>
      )}
      {c.statMethod === 'points' && <Hint live>{`Total ${sum(STATS.map((s) => c.stats[s]))} / ${POINT_BUY_TOTAL}`}</Hint>}
      {STATS.map((s) => (
        <NumField
          key={s}
          label={`${s} ${STAT_NAMES[s]}`}
          min={3}
          max={18}
          hint={[`Test ${c.stats[s] * 5}%`, featureOf(s, c.stats[s]), before && before[s] !== c.stats[s] && `was ${before[s]}`]
            .filter(Boolean)
            .join(' · ')}
          value={c.stats[s]}
          onChange={(v) => edit((d) => void (d.stats[s] = v))}
        />
      ))}
    </>
  );
}

const STAT_OPTIONS = STATS.map((s) => ({ value: s, label: s }));
function Swap(props: Props) {
  const c = props.record.character;
  const [from, setFrom] = useState<Stat | ''>('');
  const [to, setTo] = useState<Stat | ''>('');
  const handleSwap = () => {
    if (!from || !to) return;
    const [a, b] = [c.stats[from], c.stats[to]];
    editing(props)((d) => void Object.assign(d.stats, { [from]: b, [to]: a }));
    props.act({ label: `${from} and ${to} swapped`, detail: `${from} ${b}, ${to} ${a}.` });
  };
  return (
    <Form action="Swap scores" off={(!from || !to || from === to) && 'Select two different stats'} onSubmit={handleSwap}>
      <Select visible label="Swap" value={from} placeholder="Stat…" onChange={setFrom} options={STAT_OPTIONS} />
      <Select visible label="With" value={to} placeholder="Stat…" onChange={setTo} options={STAT_OPTIONS} />
    </Form>
  );
}

function Derived({ record: { character: c } }: Props) {
  const d = derived(c);
  return (
    <>
      <Facts
        rows={[
          { label: 'Hit Points', value: `${d.hp} · (STR + CON) ÷ 2, rounded up` },
          { label: 'Willpower Points', value: `${d.wp} · = POW` },
          { label: 'Sanity Points', value: `${d.san} · POW × 5` },
          { label: 'Breaking Point', value: `${d.bp} · SAN − POW` },
          { label: 'Maximum SAN', value: `${d.maxSan} · 99 − Unnatural` },
        ]}
      />
      {veteransOf(c).length > 0 && <Hint>Includes the Damaged Veteran adjustments of the step Details.</Hint>}
    </>
  );
}

// ---- Profession
const altLabel = (a: Alt) => `${a.family}${a.type ? `(${a.type})` : a.askType ? ' (type)' : ''} ${a.rating}%`;

/** One group of professions. The four groups are one choice. */
function Professions({ record, up, options, label }: Bare & { label: string; options: { value: string; label: string; text: string }[] }) {
  const c = record.character;
  const edit = editing({ up });
  const undoToast = useUndoToast();
  const handlePick = (id: string) => {
    const { professionId, orPicks, picks, types } = c;
    edit((d) => setProfession(d, id));
    if (picks.length || Object.keys(orPicks).length || Object.keys(types).length)
      undoToast('Changed profession', puttingBack({ up }, record, { professionId, orPicks, picks, types }));
  };
  return <Picks label={label} value={c.professionId} onChange={handlePick} options={options} />;
}
const GROUPS: { id: Group | 'own'; title: string; options: { value: string; label: string; text: string }[] }[] = [
  ...(['core', 'additional', 'agency'] as const).map((g) => ({
    id: g,
    title: GROUP_LABEL[g],
    options: PROFESSIONS.filter((p) => p.group === g).map((p) => ({ value: p.id, label: p.name, text: plural(p.bonds, 'bond') })),
  })),
  { id: 'own', title: 'Your own profession', options: [{ value: CUSTOM_ID, label: 'Build a new profession', text: 'p. 26' }] },
];

/** The type of a skill that needs one, such as a language. */
const SlotType = ({ record, up, slot, alt }: Bare & { slot: Slot; alt: Alt }) => (
  <TypeInput
    label={`${alt.family} type`}
    suggestions={TYPE_SUGGESTIONS[alt.family] ?? []}
    value={record.character.types[slot.id] ?? ''}
    onChange={(v) => editing({ up })((d) => void (d.types[slot.id] = v))}
  />
);

const kitFor = (a: Agent) => {
  const p = a.character.professionId === CUSTOM_ID ? undefined : professionOf(a.character);
  return p && { ...slotsOf(p), p };
};
function Kit(props: Props) {
  const c = props.record.character;
  const kit = kitFor(props.record);
  if (!kit) return;
  const { p, fixed } = kit;
  const facts = [p.page, p.stats.length > 0 && `recommended ${p.stats.join(', ')} ≥ 10`, plural(p.bonds, 'bond')];
  return (
    <>
      <Hint>{`${p.name}: ${facts.filter(Boolean).join(' · ')}`}</Hint>
      {fixed.map((slot) => {
        const at = c.orPicks[slot.id] ?? 0;
        const alt = slot.alts[at] ?? slot.alts[0]!;
        return (
          <Row key={slot.id}>
            {slot.alts.length === 1 ? (
              <Hint>{altLabel(alt)}</Hint>
            ) : (
              <Picks
                label={slot.alts.map(altLabel).join(' or ')}
                value={String(at)}
                onChange={(v) => editing(props)((d) => chooseAlt(d, slot.id, Number(v)))}
                options={slot.alts.map((a, i) => ({ value: String(i), label: altLabel(a) }))}
              />
            )}
            {alt.askType && <SlotType record={props.record} up={props.up} slot={slot} alt={alt} />}
          </Row>
        );
      })}
    </>
  );
}
function Optional(props: Props) {
  const c = props.record.character;
  const kit = kitFor(props.record);
  if (!kit) return;
  return (
    <>
      <Hint live>{`Choose ${kit.n} (${c.picks.length}/${kit.n})`}</Hint>
      <Picks
        label="Optional skills"
        count={kit.n}
        value={c.picks}
        onChange={(picks) => editing(props)((d) => void (d.picks = picks))}
        options={kit.options.map((o) => ({
          value: o.id,
          label: o.alts.map(altLabel).join(' / '),
          off: duplicatesKit(c, o) && 'already have',
        }))}
      />
      {kit.options
        .filter((o) => c.picks.includes(o.id) && o.alts[0]!.askType)
        .map((o) => (
          <SlotType key={o.id} record={props.record} up={props.up} slot={o} alt={o.alts[0]!} />
        ))}
    </>
  );
}
const postingsFor = (a: Agent) => POSTINGS.filter((x) => x.professions.includes(a.character.professionId));
const Postings = ({ record }: Props) => (
  <Facts rows={postingsFor(record).map((x) => ({ label: `${x.agency} ${x.unit} (${x.page})`, value: x.bonus.join(', ') }))} />
);

function OwnProfession(props: Props) {
  const { custom } = props.record.character;
  const edit = editing(props);
  return (
    <>
      <Field label="Profession name" max={MAX_NAME} value={custom.name} onChange={(v) => edit((d) => void (d.custom.name = v))} />
      <Select
        visible
        label="Number of Bonds"
        value={String(custom.bonds)}
        onChange={(v) => edit((d) => void (d.custom.bonds = Number(v)))}
        options={['1', '2', '3', '4'].map((n) => ({ value: n, label: n }))}
      />
      <Hint
        live
      >{`${customBudget(custom.bonds)} points · ${customLeft(props.record.character)} left · max ${CUSTOM_MAX_RATING}% each`}</Hint>
      {custom.skills.map((key, i) => (
        <Row key={i}>
          <SkillPicker label={`Skill ${i + 1}`} value={key} onChange={(v) => edit((d) => void (d.custom.skills[i] = v))} />
          <NumField
            label={`Points ${i + 1}`}
            max={CUSTOM_MAX_RATING}
            value={custom.points[i] ?? 0}
            onChange={(v) => edit((d) => void (d.custom.points[i] = v))}
          />
          {key && <Hint>{`→ ${baseRating(key) + (custom.points[i] ?? 0)}%`}</Hint>}
        </Row>
      ))}
    </>
  );
}

function Bonus(props: Props) {
  const { bonusPackage, bonus } = props.record.character;
  const edit = editing(props);
  const undoToast = useUndoToast();
  const handlePackage = (id: string) => {
    edit((d) => setPackage(d, id));
    if (id && bonus.some(Boolean)) undoToast('Replaced bonus skills', puttingBack(props, props.record, { bonusPackage, bonus }));
  };
  return (
    <>
      <Hint>{`Pick ${BONUS_PICKS} for +${BONUS_POINTS}% each, max ${MAX_CREATION_SKILL}%. Repeats stack. Not Unnatural.`}</Hint>
      <Select
        visible
        label="Package (p. 27)"
        value={bonusPackage}
        onChange={handlePackage}
        options={[{ value: '', label: '— custom —' }, ...PACKAGES.map((p) => ({ value: p.id, label: p.name }))]}
      />
      {bonus.map((key, i) => (
        <SkillPicker key={i} label={`Bonus ${i + 1} (+${BONUS_POINTS})`} value={key} onChange={(v) => edit((d) => void (d.bonus[i] = v))} />
      ))}
    </>
  );
}

function Adjust(props: Props) {
  const { adjust } = props.record.character;
  const edit = editing(props);
  const [key, setKey] = useState('');
  const open = !key ? 'Select a skill' : TYPED_SKILLS.includes(familyOf(key)) && !typeOf(key).trim() ? 'Write its type' : '';
  const handleAdd = () => {
    edit((d) => void (d.adjust[key] ??= 10));
    setKey('');
  };
  return (
    <>
      <Hint>Agreed fudges, added to the total of the skill (±99). A positive one skips the 80% warning.</Hint>
      <Items
        label="Handler adjustments"
        items={Object.entries(adjust)}
        name={([skill]) => skill}
        update={(change) => edit((d) => void (d.adjust = Object.fromEntries(change(Object.entries(d.adjust)))))}
      >
        {([skill, n]) => (
          <NumField
            aria-label={`${skill} adjustment`}
            min={-99}
            max={99}
            value={n}
            onChange={(v) => edit((d) => void (d.adjust[skill] = v))}
          />
        )}
      </Items>
      <Form action="Add adjustment" off={open} onSubmit={handleAdd}>
        <SkillPicker label="Adjust skill" value={key} onChange={setKey} />
      </Form>
    </>
  );
}

const chosenSkills = (a: Agent) => skillsOf(a.character).filter((s) => s.professional !== null || s.bonus || s.veteran || s.adjust);
const SkillsSoFar = ({ record }: Props) => <Facts rows={chosenSkills(record).map((s) => ({ label: s.key, value: skillText(s) }))} />;

// ---- Bonds and details
function BondNames(props: Props) {
  const c = props.record.character;
  const score = derived(c).bondScore;
  const set = (i: number, key: 'name' | 'note') => (v: string) =>
    editing(props)((d) => {
      while (d.bonds.length <= i) d.bonds.push({ name: '', note: '' });
      d.bonds[i]![key] = v;
    });
  return (
    <>
      <Hint>{`Real people or groups. Each Bond starts at your CHA (${score}) and can never exceed it.`}</Hint>
      {!professionOf(c) && <Hint>Choose a profession first.</Hint>}
      {Array.from({ length: bondCount(c) }, (_, i) => (
        <Row key={i}>
          <Field label={`Bond ${i + 1}, score ${score}`} max={MAX_LINE} value={c.bonds[i]?.name ?? ''} onChange={set(i, 'name')} />
          <Field label={`Note on Bond ${i + 1}`} max={MAX_LINE} value={c.bonds[i]?.note ?? ''} onChange={set(i, 'note')} />
        </Row>
      ))}
      <Hint>{`Ideas: ${SAMPLE_BONDS.join(' · ')}`}</Hint>
    </>
  );
}

function Details(props: Props) {
  const c = props.record.character;
  const edit = editing(props);
  const handleRoll = (key: DetailKey) => () => {
    const value = rollDetail(c, key);
    edit((d) => void (d.details[key] = value));
  };
  return DETAIL_FIELDS.map(({ key, label, max, prose }) => (
    <Field
      key={key}
      label={label}
      area={prose}
      max={max}
      slot={canRollDetail(c, key) && <Action onPress={handleRoll(key)}>{`Roll ${label.replace(' (optional)', '')}`}</Action>}
      value={c.details[key]}
      onChange={(v) => edit((d) => void (d.details[key] = v))}
    />
  ));
}

function Motivations(props: Props) {
  const c = props.record.character;
  const set = (i: number, value: string) => editing(props)((d) => setLine(d.motivations, i, value));
  const handleRoll = (i: number) => () => {
    const value = rollMotivation(c);
    if (value) set(i, value);
  };
  return [0, 1, 2, 3, 4].map((i) => (
    <Field
      key={i}
      label={`Motivation ${i + 1}`}
      max={MAX_LINE}
      slot={<Action onPress={handleRoll(i)}>{`Roll motivation ${i + 1}`}</Action>}
      value={c.motivations[i] ?? ''}
      onChange={(v) => set(i, v)}
    />
  ));
}

function Veterans(props: Props) {
  const c = props.record.character;
  const edit = editing(props);
  const chosen = veteransOf(c);
  const extra = chosen.find((v) => v.extraSkills)?.extraSkills;
  return (
    <>
      <Picks
        label="Damaged veteran"
        count={VETERANS.length}
        value={chosen.map((v) => v.id)}
        onChange={(ids) => edit((d) => setVeterans(d, ids))}
        options={VETERANS.map((v) => ({ value: v.id, label: v.name, text: v.effects.join('; ') }))}
      />
      {chosen.some((v) => v.id === 'unnatural') && (
        <TypeInput
          label="New disorder (p. 72)"
          suggestions={UNNATURAL_DISORDERS}
          value={c.disorder}
          onChange={(v) => edit((d) => void (d.disorder = v))}
        />
      )}
      {extra &&
        Array.from({ length: extra.count }, (_, i) => (
          <SkillPicker
            key={i}
            label={`+${extra.amount}% skill ${i + 1}`}
            value={c.veteranSkills[i] ?? ''}
            onChange={(v) => edit((d) => setLine(d.veteranSkills, i, v))}
          />
        ))}
    </>
  );
}

// ---- Review. A theme prints only the sections whose ID starts with "file".
const Output = ({ record: { character: c } }: Props) => (
  <>
    <Hint>{blocking(validate(c)).length ? 'Incomplete' : 'Cleared'}</Hint>
    {validate(c).map((i) => (
      <Hint key={i.msg}>{`${TAB[i.step]}: ${i.msg}`}</Hint>
    ))}
    <Row>
      <Action onPress={() => print()}>Print / PDF</Action>
      <Action onPress={() => exportJson(c)}>Export JSON</Action>
      <CopyButton label="Copy text" ok="Copied ✓" text={() => asciiSheet(c)} />
    </Row>
  </>
);
function StatFile({ record: { character: c } }: Props) {
  const d = derived(c);
  return <Facts rows={[...statRows(c), { label: 'Derived', value: `HP ${d.hp} · WP ${d.wp} · SAN ${d.san}/${d.maxSan} · BP ${d.bp}` }]} />;
}
const SkillFile = ({ record: { character: c } }: Props) => (
  <Facts
    rows={skillsOf(c)
      .filter((s) => s.total > 0)
      .map((s) => ({ label: s.key, value: skillText(s) }))}
  />
);

/** On every step. Alt+I opens it too. */
function Import(props: Props) {
  useLastStep();
  const [asking, setAsking] = useState(false);
  const latest = useLatest(props.record);
  const navigate = useNavigate();
  const undoToast = useUndoToast();
  const picker = useJsonPicker(async (file) => {
    const agent = await importJson(file).catch(() => null);
    if (!agent) return props.act({ label: 'Import', detail: 'Not a valid Agent file.' });
    const before = latest.current;
    editing(props)((d) => void Object.assign(d, agent));
    props.act({ label: 'Import', detail: 'The Agent of the file is here.' });
    void navigate('#scores');
    undoToast('Imported an agent', puttingBack(props, before));
  });
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      // Alt+key, never a bare letter, so typing and speech input can't trigger it (WCAG 2.1.4). Option+I is a dead key on macOS (î), so text fields are left alone.
      if (!e.altKey || e.ctrlKey || e.metaKey || e.code !== 'KeyI') return;
      if (e.target instanceof Element && e.target.matches('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      setAsking(true);
    };
    addEventListener('keydown', handleKey);
    return () => removeEventListener('keydown', handleKey);
  }, []);
  return (
    <>
      <Action onPress={() => setAsking(true)}>[Alt+I] Import agent</Action>
      {picker.input}
      <ConfirmDialog open={asking} title="Import an agent" confirm="Import" onClose={() => setAsking(false)} onConfirm={picker.open}>
        Importing a file replaces this Agent. Continue?
      </ConfirmDialog>
    </>
  );
}

const OPEN = { stats: openItems('stats'), profession: openItems('profession'), bonds: openItems('bonds'), details: openItems('details') };
/** The first open item of the other steps: a review is not complete before they are. */
const firstOpen = (a: Agent) =>
  Object.values(OPEN)
    .map((s) => s.missing?.(a))
    .find((m) => !!m) ?? false;

export const steps: Section<Agent>[] = [
  { id: 'import', title: 'Import', tab: false, Body: Import },
  { id: 'scores', title: 'Statistics', source: 'p. 14', Body: Scores },
  { id: 'swap', title: 'Swap two scores', tab: 'Statistics', Body: Swap },
  { id: 'derived', title: 'Derived attributes', source: 'p. 18', tab: 'Statistics', Body: Derived },
  OPEN.stats,
  ...GROUPS.map(({ id, title, options }) => ({
    id: `group-${id}`,
    title,
    source: 'pp. 20–28, 106–163',
    tab: TAB.profession,
    Body: ({ record, up }: Props) => <Professions record={record} up={up} label={title} options={options} />,
  })),
  {
    id: 'own',
    title: 'New profession',
    source: 'p. 26',
    tab: TAB.profession,
    when: (a) => a.character.professionId === CUSTOM_ID,
    Body: OwnProfession,
  },
  { id: 'kit', title: 'Professional skills', tab: TAB.profession, when: (a) => !!kitFor(a), Body: Kit },
  { id: 'optional', title: 'Optional skills', tab: TAB.profession, when: (a) => !!kitFor(a)?.n, Body: Optional },
  {
    id: 'postings',
    title: 'Posting suggestions',
    tab: TAB.profession,
    when: (a) => postingsFor(a).length > 0,
    Body: Postings,
  },
  { id: 'bonus', title: 'Bonus skill points', source: 'p. 27', tab: TAB.profession, Body: Bonus },
  { id: 'adjust', title: 'Handler adjustments', tab: TAB.profession, Body: Adjust },
  { id: 'so-far', title: 'Skills so far', tab: TAB.profession, when: (a) => chosenSkills(a).length > 0, Body: SkillsSoFar },
  OPEN.profession,
  { id: 'bonds', title: 'Bonds', source: 'p. 36', Body: BondNames },
  OPEN.bonds,
  { id: 'details', title: 'Details', source: 'pp. 36–38', Body: Details },
  { id: 'motivations', title: 'Motivations, up to five', tab: TAB.details, Body: Motivations },
  { id: 'veterans', title: 'Damaged veterans, optional', source: 'p. 38', tab: TAB.details, Body: Veterans },
  OPEN.details,
  { id: 'review', title: 'Review', missing: firstOpen, Body: Output },
  { id: 'file', title: 'Personnel file', tab: 'Review', Body: ({ record }) => <Facts rows={fileRows(record.character)} /> },
  { id: 'file-stats', title: 'Scores', tab: 'Review', Body: StatFile },
  { id: 'file-skills', title: 'Skills', tab: 'Review', Body: SkillFile },
  {
    id: 'file-ties',
    title: 'Bonds and motivations',
    tab: 'Review',
    Body: ({ record: { character: c } }) => <Facts rows={tieRows(c, derived(c).bondScore)} />,
  },
];
