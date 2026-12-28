import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, CopyButton, Counter, ErrorNote, Field, Hint, Select } from '@dice-jar/browser';
import { Action, defineView, Facts, Form, Row, Score, type Section, type SectionProps } from '@dice-jar/app';
import { NOTATION_MAX_LENGTH, rollNotation } from '@dice-jar/dice';
import { agentStore, readImport } from '@/lib/agents';
import * as play from '@/model/actions';
import { agentSchema, type Agent, type Played } from '@/model/agent';
import { newCharacter } from '@/model/character';
import {
  MAX_NOTES,
  SAN_KINDS,
  SAN_KIND_LABEL,
  SAN_LOSS,
  advanceSkills,
  bondScoreOf,
  canHeal,
  canInjuryTest,
  capsOf,
  coreTests,
  effStat,
  followCharacter,
  gainsText,
  loseSan,
  maxSanOf,
  refreshSpent,
  setUnnatural,
  unnaturalOf,
  withBond,
  type SanKind,
} from '@/model/live';
import { featureRows, fileRows, skillText } from '@/model/text';
import { isBlankAgent, summary } from '@/model/summary';
import { activeBonds, filterSkills, motivationsOf, skillsOf } from '@/rules';
import { STATS, STAT_NAMES, type Stat } from '@/rules/data/creation';
import { lowHp, wpNote } from '@/rules/outcome';
import { HeldLoss } from './custom/HeldLoss';
import { steps } from './creator';
import { openTable, setTable, useTable } from './table';
import { did, useTest } from './tests';

type Props = SectionProps<Played>;

const bondOptions = ({ character }: Played) => activeBonds(character).map((b) => ({ value: String(b.i), label: b.name }));

/** Always open: what changes the next test, and the cost of a fumble. */
function Penalties({ record: { live: l }, act, up }: Props) {
  const { fumble, distracted } = useTable();
  const { id = '' } = useParams();
  useEffect(() => void openTable(id), [id]);
  const pay = (label: string, cost: play.Result) => {
    act(did(label, cost));
    setTable({ fumble: '' });
  };
  return (
    <>
      <Counter showMax label="Penalty %" value={l.penalty} step={10} max={60} onChange={(v) => up((d) => void (d.live.penalty = v))} />
      <ErrorNote>{l.exhausted && "Exhausted: −20% to every test until a full night's sleep (p. 47)."}</ErrorNote>
      <ErrorNote>{distracted && 'Distracted: the next test is at −20%.'}</ErrorNote>
      <HeldLoss />
      {fumble && (
        <Row className="fumble">
          <Hint>{`Fumble on ${fumble} (p. 44). The Handler picks a cost:`}</Hint>
          <Action onPress={() => pay('Strain', play.strain(l))}>Strain: −1D6 HP</Action>
          <Action onPress={() => pay('Burnout', play.burnout(l))}>Burnout: −1D6 WP</Action>
          <Action onPress={() => pay('Exhaustion', play.exhaust(l))}>Exhaustion</Action>
          <Action onPress={() => setTable({ fumble: '', distracted: true })}>Distraction: next test −20%</Action>
          <Action onPress={() => setTable({ fumble: '' })}>Dismiss</Action>
          <Hint>
            Strain and burnout may instead cost 1D4 of STR, CON or DEX / INT, POW or CHA temporarily (use “lost” in Statistics). Alienation:
            an NPC's CHA and Persuade tests auto-fail. Confusion: false information.
          </Hint>
        </Row>
      )}
    </>
  );
}

function Vitals({ record, act, up }: Props) {
  const { character: c, live: l } = record;
  const test = useTest(record);
  const [injury, setInjury] = useState<number>();
  const caps = capsOf(c, l);
  const handleTest = () => {
    const t = test('CON×5 (injury)', effStat(c, l, 'CON') * 5);
    const amount = play.lowestD10(t.roll);
    const what = t.ok ? 'No permanent injury.' : `Permanent injury: the Handler picks a stat to lose ${amount} (p. 55).`;
    act({ ...t.result, detail: `${t.result.detail}. ${what}`, change: (d) => void (d.live = play.spendInjuryTest(d.live)) });
    setInjury(t.ok ? undefined : amount);
  };
  const handleInjury = (stat: Stat, amount: number) => () => {
    act(did('Injury', play.applyInjury(c, l, stat, amount)));
    setInjury(undefined);
  };
  return (
    <>
      <Counter
        showMax
        label="HP"
        warn={lowHp(l.hp)}
        value={l.hp}
        max={caps.hp}
        onChange={(v) => up((d) => void (d.live = refreshSpent({ ...d.live, hp: v })))}
      />
      <ErrorNote>{l.hp === 0 && '0 HP: dead. First Aid within CON minutes can resuscitate (p. 55).'}</ErrorNote>
      <ErrorNote>
        {l.hp > 0 &&
          lowHp(l.hp) &&
          '2 HP or fewer: unconscious. Make the CON×5 injury test, and SAN 0/1D6 (pp. 55, 67). A hit for half your HP also stuns.'}
      </ErrorNote>
      <Counter showMax label="WP" warn={!!wpNote(l.wp)} value={l.wp} max={caps.wp} onChange={(v) => up((d) => void (d.live.wp = v))} />
      <ErrorNote>{l.wp === 0 && '0 WP: the Handler controls the Agent and no test can succeed (p. 47).'}</ErrorNote>
      <ErrorNote>{l.wp > 0 && !!wpNote(l.wp) && '1–2 WP: emotional breakdown, −20% to everything (p. 47).'}</ErrorNote>
      <Action off={!(l.hp > 0 && lowHp(l.hp) && canInjuryTest(l)) && 'Only at HP 1 or 2, once for each injury'} onPress={handleTest}>
        CON×5 injury test
      </Action>
      {injury !== undefined && (
        <Row className="injury">
          <Hint>{`Permanent injury: lose ${injury} from`}</Hint>
          {STATS.map((s) => (
            <Action key={s} onPress={handleInjury(s, injury)}>
              {s}
            </Action>
          ))}
          <Action onPress={() => setInjury(undefined)}>Skip</Action>
        </Row>
      )}
    </>
  );
}

function Rest({ record, act, up }: Props) {
  const { character: c, live: l } = record;
  const test = useTest(record);
  const { rest, sleep } = l.spent;
  const once = 'Once a day: press New day';
  const handleRest = () => {
    const t = test('CON×5 (rest)', effStat(c, l, 'CON') * 5);
    const live = refreshSpent(play.recuperate(c, l, t.outcome));
    act({ ...t.result, detail: `${t.result.detail}. HP ${l.hp} → ${live.hp}`, change: (d) => void (d.live = live) });
  };
  return (
    <Row>
      <Action off={!canHeal(l) && 'First aid: again after more damage'} onPress={() => act(did('First aid', play.heal(c, l)))}>
        Heal 1D4
      </Action>
      <Action off={rest && once} onPress={handleRest}>
        Rest a day (CON×5)
      </Action>
      <Action off={sleep && once} onPress={() => act(did('Sleep', play.sleep(c, l)))}>
        Full night's sleep
      </Action>
      {(rest || sleep) && (
        <Action onPress={() => up((d) => void Object.assign(d.live.spent, { rest: false, sleep: false }))}>New day</Action>
      )}
    </Row>
  );
}

function Statistics({ record, act, up }: Props) {
  const { character: c, live: l } = record;
  const test = useTest(record);
  return coreTests({ c, l })
    .filter((t) => t.id !== 'san')
    .map((t) => {
      const stat = STATS.find((s) => t.id === `stat:${s}`);
      return (
        <Score
          key={t.id}
          label={stat ? STAT_NAMES[stat] : t.label}
          value={t.chance}
          text={stat ? `${effStat(c, l, stat)} · ${t.chance}%` : `${t.chance}%`}
          onRoll={() => act(test(t.label, t.chance, { flat: !!t.flat }).result)}
        >
          {stat && (
            <Counter
              label={`${stat} lost`}
              value={l.statLoss[stat] ?? 0}
              max={18}
              onChange={(v) => up((d) => void (d.live.statLoss[stat] = v))}
            />
          )}
        </Score>
      );
    });
}

function Sanity({ record, act, up }: Props) {
  const { character: c, live: l } = record;
  const test = useTest(record);
  const [kind, setKind] = useState<SanKind>('violence');
  const { loss } = useTable();
  const [pending, setPending] = useState<play.PendingSan>(); // waits for the choice of the player, also after another roll
  const [picked, setPicked] = useState('');
  const bonds = bondOptions(record);
  const bond = (bonds.find((b) => b.value === picked) ?? bonds[0])?.value ?? '';

  const handleLoss = () => {
    let t: ReturnType<typeof test> | undefined;
    const p = play.planSanLoss(l, kind, loss, () => (t = test(SAN_LOSS, l.san)));
    if ('error' in p) return act({ label: SAN_LOSS, detail: p.error });
    setPending(p);
    act({ label: SAN_LOSS, ...t?.result, detail: p.result });
  };
  const handleRepress = () => {
    let t: ReturnType<typeof test> | undefined;
    const done = play.repress(c, l, Number(bond), (wp) => (t = test('SAN (repress)', l.san, { wp })).ok);
    act({ ...did('Repress', done), ...t?.result, detail: done.notes.join(' ') });
  };
  const handleProject = (p: play.PendingSan) => () => {
    const done = play.project(c, l, p, Number(bond));
    act(did('Projected', done));
    setPending(done.pending);
  };
  const handleApply = (p: play.PendingSan) => () => {
    act(did(`Lost ${p.amount} SAN`, loseSan(c, l, p.amount, p.kind)));
    setPending(undefined);
  };
  return (
    <>
      <Counter
        showMax
        label="SAN"
        warn={l.san <= l.bp}
        value={l.san}
        max={maxSanOf(c, l)}
        onChange={(v) => up((d) => void (d.live.san = v))}
        onRoll={() => act(test('SAN test', l.san).result)}
      />
      <Counter label="Breaking pt" value={l.bp} onChange={(v) => up((d) => void (d.live.bp = v))} />
      <Counter
        showMax
        label="Unnatural"
        note="Raises with exposure. Maximum SAN is 99 minus it (p. 15)."
        value={unnaturalOf(c, l)}
        max={99}
        onChange={(v) => up((d) => void (d.live = setUnnatural(c, d.live, v)))}
      />
      <ErrorNote>{l.san <= l.bp && 'SAN at or below breaking point.'}</ErrorNote>
      <Facts
        rows={[
          { label: 'Adaptation to violence', value: `${l.adapt.v} of 3` },
          { label: 'Adaptation to helplessness', value: `${l.adapt.h} of 3` },
        ]}
      />
      <Form action="Roll SAN loss" onSubmit={handleLoss}>
        <Select
          label="Trauma type"
          value={kind}
          onChange={setKind}
          options={SAN_KINDS.map((k) => ({ value: k, label: SAN_KIND_LABEL[k] }))}
        />
        <Field
          label="Loss"
          hint="Success/failure, like 0/1D4. Extra victims go on the failure die: 1D6+2, capped at 6."
          value={loss}
          onChange={(v) => setTable({ loss: v })}
        />
      </Form>
      {pending && (
        <Row className="pending">
          <ErrorNote>{`${pending.amount} SAN to lose (${pending.kind}).`}</ErrorNote>
          <Action onPress={handleApply(pending)}>Apply</Action>
          <Action off={!bond && 'No Bonds'} onPress={handleProject(pending)}>
            Project onto Bond (1D4 WP)
          </Action>
          <Action onPress={() => setPending(undefined)}>Cancel</Action>
        </Row>
      )}
      <Select visible label="Bond to strain" value={bond} onChange={setPicked} options={bonds} disabled={!bond} />
      <Action off={!bond && 'No Bonds'} onPress={handleRepress}>
        Repress insanity (1D4 WP)
      </Action>
    </>
  );
}

function Mind({ record: { character: c, live: l }, act }: Props) {
  const [name, setName] = useState('');
  const [picked, setPicked] = useState('');
  const left = motivationsOf(c).filter((m) => !l.dropped.includes(m));
  const lost = left.includes(picked) ? picked : '';
  const handleAdd = () => {
    act(did('Disorder', play.addDisorder(l, name.trim(), lost)));
    setName('');
    setPicked('');
  };
  return (
    <>
      <Facts
        rows={[
          { label: 'Motivations', value: left.join(' · ') || 'none left' },
          { label: 'Disorders', value: l.disorders.join(' · ') || 'none' },
        ]}
      />
      <Hint>Each time the Breaking Point is reached, a disorder replaces one motivation (pp. 38, 69).</Hint>
      <Form action="Add disorder" off={!name.trim() && 'Write its name'} onSubmit={handleAdd}>
        <Field label="New disorder" max={100} value={name} onChange={setName} />
        <Select
          visible
          label="Motivation it replaces"
          value={lost}
          onChange={setPicked}
          options={[{ value: '', label: '— no motivation lost —' }, ...left.map((m) => ({ value: m, label: m }))]}
        />
      </Form>
    </>
  );
}

function Bonds({ record: { character: c, live: l }, up }: Props) {
  const max = capsOf(c, l).bondScore;
  return activeBonds(c).map((b) => (
    <Counter
      key={b.i}
      showMax
      label={b.name}
      note={b.note}
      value={bondScoreOf(c, l, b.i)}
      max={max}
      onChange={(v) => up((d) => void (d.live.bonds = withBond(d.live.bonds, b.i, v, max)))}
    />
  ));
}

function Skills({ record, act, up }: Props) {
  const { character: c, live: l } = record;
  const test = useTest(record);
  const [find, setFind] = useState('');
  const rows = filterSkills(
    skillsOf(c, l.advance).filter((s) => s.total > 0),
    find,
  );
  const handleRoll = (key: string, chance: number) => () => {
    const t = test(key, chance);
    act({ ...t.result, ...(!t.ok && { change: (d) => void (d.live = play.checkSkill(d.live, key, chance)) }) });
  };
  const handleEnd = () => {
    const { live, gains } = advanceSkills(c, l);
    const notes = [gains.length ? `${gainsText(gains)}.` : 'No checked skills could advance.'];
    act(did('Skills advanced (p. 28)', { live, notes }));
  };
  return (
    <>
      <Action off={!l.checked.length && 'No checked skills'} onPress={handleEnd}>
        {`End session: advance ${l.checked.length} checked`}
      </Action>
      <Field label="Search skills" type="search" value={find} onChange={setFind} />
      {!rows.length && <Hint>{`No skill matches “${find}”.`}</Hint>}
      {rows.map((s) => (
        <Score key={s.key} label={s.key} value={s.total} text={skillText(s)} onRoll={handleRoll(s.key, s.total)}>
          {l.checked.includes(s.key) && (
            <Check selected onChange={() => up((d) => void (d.live = play.uncheckSkill(d.live, s.key)))}>
              Failed this session
            </Check>
          )}
        </Score>
      ))}
    </>
  );
}

// shortcut: the roll shows here and not in the log, because the rules only accept d% tests from browsers; log it once they allow dice.
// Step 10c makes a shared `Dice` section of it.
function Dice({ act }: Props) {
  const [text, setText] = useState('1D6');
  const handleRoll = () => {
    const r = rollNotation(text);
    if (!r.ok) return act({ label: 'Dice', detail: r.error });
    const { notation, breakdown, total } = r.outcome;
    act({ label: notation.toUpperCase(), detail: `${breakdown} → ${Math.max(0, total)}` }); // like damage and loss, never below 0
  };
  return (
    <Form action="Roll" onSubmit={handleRoll}>
      <Field label="Dice" autoComplete="off" spellCheck={false} max={NOTATION_MAX_LENGTH} value={text} onChange={setText} />
    </Form>
  );
}

const File = ({ record: { character: c } }: Props) => <Facts rows={[...fileRows(c), ...featureRows(c)]} />;

const Notes = ({ record, up }: Props) => (
  <Field area rows={6} label="Notes" max={MAX_NOTES} value={record.live.notes} onChange={(v) => up((d) => void (d.live.notes = v))} />
);

const Share = () => (
  <Row>
    <CopyButton label="Copy agent link" text={() => location.origin + location.pathname} />
  </Row>
);

const sheet: Section<Played>[] = [
  { id: 'penalties', title: 'Penalties', source: 'pp. 44, 47', tab: false, Body: Penalties },
  { id: 'vitals', title: 'Vitals', source: 'pp. 47, 55', Body: Vitals },
  { id: 'rest', title: 'Healing and rest', source: 'pp. 47, 55', tab: 'Vitals', Body: Rest },
  { id: 'dice', title: 'Dice roller', tab: 'Vitals', Body: Dice },
  { id: 'stats', title: 'Statistics', Body: Statistics },
  { id: 'sanity', title: 'Sanity', source: 'pp. 66–75', Body: Sanity },
  { id: 'mind', title: 'Mind', source: 'pp. 38, 69', tab: 'Sanity', Body: Mind },
  { id: 'bonds', title: 'Bonds', tab: 'Sanity', Body: Bonds },
  { id: 'skills', title: 'Skills', source: 'p. 28', Body: Skills },
  { id: 'file', title: 'Personnel file', tab: 'File', Body: File },
  { id: 'notes', title: 'Notes', tab: 'File', Body: Notes },
  { id: 'share', title: 'Agent link', tab: 'File', Body: Share },
];

export default defineView({
  schema: agentSchema,
  summary,
  store: agentStore,
  fromFile: readImport,
  empty: (): Agent => ({ character: newCharacter(), live: null }),
  isBlank: isBlankAgent,
  create: {
    steps,
    finish: 'Live sheet',
    edit: 'Edit agent',
    isDone: (a) => !!a.live,
    done: (a) => void (a.live ??= followCharacter(null, a.character, a.character)),
  },
  sheet: sheet as unknown as Section<Agent>[], // safe: `isDone` lets the sheet open only when `live` exists
});
