// The threats of the GM (Book 1, pp. 277-290). The types and their moves are in `rules/threats.ts`.
import { useState } from 'react';
import { cn } from '@dice-jar/cn';
import { Check, Field, Hint, Select } from '@dice-jar/browser';
import { Action, Items, Row, type SectionProps } from '@dice-jar/app';
import { generateId } from '@/lib/id';
import type { Threat, ThreatTracker, ThreatType } from '@/model';
import { THREAT_TRACKERS, THREAT_TYPES } from '@/rules/threats';
import { Collapse, List } from '@/ui';
import { FormDialog } from './custom/Dialog';
import { Intro, Summary } from './custom/Entries';
import { Name, Said, Titled } from './custom/Rules';
import { NameField } from './fields';
import type { GmPage } from './gm';
import { editPart } from './marks';

const MAX_PORTENTS = 10; // also in firestore.rules (isValidThreat)
const TYPE_OPTIONS = THREAT_TYPES.map((t) => ({ value: t.id, label: t.label }));
const TRACKER_OPTIONS = THREAT_TRACKERS.map((t) => ({ value: t.id, label: t.label }));

const NEW = { name: '', type: 'villain' as ThreatType, tracker: 'nearby' as ThreatTracker };

export default function Threats({ record, up }: SectionProps<GmPage>) {
  const [adding, setAdding] = useState(false);
  const all = record.threatList ?? [];
  const off = (x: Threat) => !!x.crossedOff;
  const handleAdd = (threat: typeof NEW) => {
    const added = { ...threat, id: generateId() };
    up((g) => void (g.threatList ??= []).push(added));
  };
  const group = (label: string, has: (x: Threat) => boolean) => (
    <Items
      label={label}
      items={all.filter(has)}
      name={(x) => x.name}
      update={(change) => up((g) => void (g.threatList = editPart(g.threatList ?? [], (g.threatList ?? []).filter(has), change)))}
    >
      {(x) => (
        <OneThreat
          threat={x}
          save={(change) =>
            up((g) => {
              const now = g.threatList?.find((t) => t.id === x.id);
              if (now) change(now);
            })
          }
        />
      )}
    </Items>
  );
  return (
    <>
      <Intro action="Add threat" onAdd={() => setAdding(true)}>
        Everyone in this game can see these threats. Keep secrets somewhere else.
      </Intro>
      {!all.length && (
        <Hint>No threats yet. Write them up after the first session, from what the players said as they introduced their characters.</Hint>
      )}
      {/* A list with nothing in it stays, because the Undo of a removed threat goes away with its list. */}
      {THREAT_TRACKERS.map(({ id, label }) => {
        const has = (x: Threat) => !off(x) && x.tracker === id;
        return (
          <Row key={id} className={all.length ? 'tracker' : 'tracker tracker--none'}>
            <Name>{label}</Name>
            {group(label, has)}
            {!all.some(has) && <Hint>Nothing here.</Hint>}
          </Row>
        );
      })}
      <Collapse className={all.some(off) ? 'crossed-off' : 'tracker--none'} label={`Crossed off (${all.filter(off).length})`}>
        {group('Crossed off', off)}
      </Collapse>
      {adding && (
        <FormDialog title="Add threat" action="Save threat" max={200} start={NEW} onSave={handleAdd} onClose={() => setAdding(false)}>
          {(draft, set) => <Kind threat={draft} onChange={set} />}
        </FormDialog>
      )}
    </>
  );
}

const Kind = ({ threat, onChange }: { threat: typeof NEW; onChange: (next: Partial<typeof NEW>) => void }) => (
  <>
    <Select visible label="Type" value={threat.type} onChange={(type) => onChange({ type })} options={TYPE_OPTIONS} />
    <Select visible label="Tracker" value={threat.tracker} onChange={(tracker) => onChange({ tracker })} options={TRACKER_OPTIONS} />
  </>
);

type Save = (change: (threat: Threat) => void) => void;
function OneThreat({ threat: x, save }: { threat: Threat; save: Save }) {
  const type = THREAT_TYPES.find((t) => t.id === x.type);
  const next = x.portents?.find((p) => !p.done && p.text.trim());
  const cx = cn('threat', x.crossedOff && 'threat--off');
  const summary = <Summary name={x.name} aside={type?.label} text={x.instinct} next={next?.text} />;
  return (
    <Collapse className={cx} label={summary}>
      <NameField value={x.name} max={200} onChange={(v) => save((t) => void (t.name = v))} />
      <Row className="pair">
        <Kind threat={x} onChange={(change) => save((t) => void Object.assign(t, change))} />
      </Row>
      <Field
        label="Instinct"
        hint='How it causes problems for others, written "to __" (for example, "to enrich himself").'
        max={200}
        value={x.instinct ?? ''}
        onChange={(v) => save((t) => void (t.instinct = v))}
      />
      <Field
        label="Description"
        area
        rows={3}
        max={4000}
        value={x.description ?? ''}
        onChange={(v) => save((t) => void (t.description = v))}
      />
      <Portents threat={x} save={save} />
      <Field label="Impending doom" max={500} value={x.impendingDoom ?? ''} onChange={(v) => save((t) => void (t.impendingDoom = v))} />
      <Field label="Stakes" area rows={3} max={2000} value={x.stakes ?? ''} onChange={(v) => save((t) => void (t.stakes = v))} />
      <Collapse label="Threat moves">
        <List variant="bullet" items={type?.moves ?? []} />
      </Collapse>
      <Action className="btn--sm" onPress={() => save((t) => void (t.crossedOff = !t.crossedOff))}>
        {x.crossedOff ? 'Restore' : 'Cross off'} <Said>{x.name}</Said>
      </Action>
    </Collapse>
  );
}

/** What happens if nobody acts (Book 1, p. 290): a box to check when it happens, and its text. */
function Portents({ threat, save }: { threat: Threat; save: Save }) {
  const portents = threat.portents ?? [];
  const patch = (id: string, next: { text: string } | { done: boolean }) =>
    save((t) => {
      for (const p of t.portents ?? []) if (p.id === id) Object.assign(p, next);
    });
  const handleAdd = () => {
    const portent = { id: generateId(), text: '', done: false };
    save((t) => void (t.portents ??= []).push(portent));
  };
  return (
    <Titled title="Grim portents">
      <Items
        label="Grim portents"
        items={portents}
        name={(p) => `Portent ${portents.indexOf(p) + 1}`}
        // An Undo that would make the list too long for the rules keeps the newer portents.
        update={(change) => save((t) => void (t.portents = change(t.portents ?? []).slice(0, MAX_PORTENTS)))}
      >
        {(p, i) => (
          <>
            <Check selected={p.done} onChange={(done) => patch(p.id, { done })}>
              <Said>{`Portent ${i + 1} happened`}</Said>
            </Check>
            <Field aria-label={`Text of portent ${i + 1}`} max={200} value={p.text} onChange={(text) => patch(p.id, { text })} />
          </>
        )}
      </Items>
      <Action className="btn--sm" off={portents.length >= MAX_PORTENTS && 'The list is full'} onPress={handleAdd}>
        Add portent
      </Action>
    </Titled>
  );
}
