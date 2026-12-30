// The threats of the GM (Book 1, pp. 277-290). The types and their moves are in `rules/threats.ts`.
import { useState } from 'react';
import { Check, EmptyState, Field, Hint, Select } from '@dice-jar/browser';
import { Action, Form, Items, type SectionProps } from '@dice-jar/app';
import { generateId } from '@/lib/id';
import type { Threat, ThreatTracker, ThreatType } from '@/model';
import { THREAT_TRACKERS, THREAT_TYPES } from '@/rules/threats';
import { Book, Name } from './custom/Rules';
import { NameField } from './fields';
import type { GmPage } from './gm';
import { editPart } from './marks';

const MAX_PORTENTS = 10; // also in firestore.rules (isValidThreat)
const TYPE_OPTIONS = THREAT_TYPES.map((t) => ({ value: t.id, label: t.label }));
const TRACKER_OPTIONS = THREAT_TRACKERS.map((t) => ({ value: t.id, label: t.label }));

export default function Threats({ record, up }: SectionProps<GmPage>) {
  const [name, setName] = useState('');
  const [type, setType] = useState<ThreatType>('villain');
  const [tracker, setTracker] = useState<ThreatTracker>('nearby');
  const [open, setOpen] = useState('');
  const all = record.threatList ?? [];
  const handleAdd = () => {
    const threat: Threat = { id: generateId(), name: name.trim(), type, tracker };
    up((g) => void (g.threatList ??= []).push(threat));
    setName('');
    setOpen(threat.id);
  };
  const groups = [
    ...THREAT_TRACKERS.map((t) => ({ label: t.label, has: (x: Threat) => !x.crossedOff && x.tracker === t.id })),
    { label: 'Crossed off', has: (x: Threat) => !!x.crossedOff },
  ];
  return (
    <>
      <Hint>Everyone in this game can see these threats. Keep secrets somewhere else.</Hint>
      {!all.length && (
        <EmptyState>
          No threats yet. Write them up after the first session, from what the players said as they introduced their characters.
        </EmptyState>
      )}
      {groups.map(({ label, has }) => {
        const shown = all.filter(has);
        return [
          !!shown.length && <Name key={`${label}-name`}>{label}</Name>,
          <Items
            key={label}
            label={label}
            items={shown}
            name={(x) => x.name}
            update={(change) => up((g) => void (g.threatList = editPart(g.threatList ?? [], (g.threatList ?? []).filter(has), change)))}
          >
            {(x) => (
              <OneThreat
                threat={x}
                open={x.id === open}
                onOpen={setOpen}
                save={(change) =>
                  up((g) => {
                    const now = g.threatList?.find((t) => t.id === x.id);
                    if (now) change(now);
                  })
                }
              />
            )}
          </Items>,
        ];
      })}
      <Form action="Add threat" off={!name.trim() && 'Enter a name'} onSubmit={handleAdd}>
        <Field label="Name of the new threat" max={200} value={name} onChange={setName} />
        <Select visible label="Type of the new threat" value={type} onChange={setType} options={TYPE_OPTIONS} />
        <Select visible label="Tracker of the new threat" value={tracker} onChange={setTracker} options={TRACKER_OPTIONS} />
      </Form>
    </>
  );
}

type Save = (change: (threat: Threat) => void) => void;
function OneThreat({ threat: x, open, onOpen, save }: { threat: Threat; open: boolean; onOpen: (id: string) => void; save: Save }) {
  const type = THREAT_TYPES.find((t) => t.id === x.type);
  const next = x.portents?.find((p) => !p.done && p.text.trim());
  return (
    <>
      <Hint>{[type?.label, x.instinct, next && `Next: ${next.text}`].filter(Boolean).join(' · ')}</Hint>
      {open && (
        <>
          <NameField value={x.name} max={200} onChange={(v) => save((t) => void (t.name = v))} />
          <Select visible label="Type" value={x.type} onChange={(v) => save((t) => void (t.type = v))} options={TYPE_OPTIONS} />
          <Select visible label="Tracker" value={x.tracker} onChange={(v) => save((t) => void (t.tracker = v))} options={TRACKER_OPTIONS} />
          <Field
            label="Instinct"
            hint='How it causes problems for others, written "to __" (for example, "to enrich himself").'
            max={200}
            value={x.instinct ?? ''}
            onChange={(v) => save((t) => void (t.instinct = v))}
          />
          <Field label="Description" area max={4000} value={x.description ?? ''} onChange={(v) => save((t) => void (t.description = v))} />
          <Portents threat={x} save={save} />
          <Field label="Impending doom" max={500} value={x.impendingDoom ?? ''} onChange={(v) => save((t) => void (t.impendingDoom = v))} />
          <Field label="Stakes" area max={2000} value={x.stakes ?? ''} onChange={(v) => save((t) => void (t.stakes = v))} />
          <Book>{`**Threat moves**\n\n${(type?.moves ?? []).map((move) => `- ${move}`).join('\n')}`}</Book>
        </>
      )}
      <Action onPress={() => onOpen(open ? '' : x.id)}>{open ? `Done with ${x.name}` : `Edit ${x.name}`}</Action>
      <Action onPress={() => save((t) => void (t.crossedOff = !t.crossedOff))}>
        {x.crossedOff ? `Restore ${x.name}` : `Cross off ${x.name}`}
      </Action>
    </>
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
    <>
      <Name>Grim portents</Name>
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
              Portent {i + 1} happened
            </Check>
            <Field label={`Text of portent ${i + 1}`} max={200} value={p.text} onChange={(text) => patch(p.id, { text })} />
          </>
        )}
      </Items>
      <Action off={portents.length >= MAX_PORTENTS && 'The list is full'} onPress={handleAdd}>
        Add portent
      </Action>
    </>
  );
}
