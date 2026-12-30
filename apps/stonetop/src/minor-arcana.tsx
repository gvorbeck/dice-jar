// The minor arcana. The book text and the rules to unlock are in `rules/arcana/minor.ts` and `lib/minorArcana.ts`.
import { Fragment } from 'react';
import { Check, EmptyState, Field, Hint } from '@dice-jar/browser';
import { Action, Items, type SectionProps } from '@dice-jar/app';
import { isMinorUnlocked, newMinorEntry, requirementKeys } from '@/lib/minorArcana';
import type { ArcanaMinorEntry, MinorArcanum } from '@/model';
import { MINOR_ARCANA } from '@/rules/arcana/minor';
import { AddArcanum, ArcanumFollower, CustomArcana, Tagged, Track } from './arcana';
import type { Sheet } from './character';
import { Book, Marked, Name } from './custom/Rules';
import { editUnique } from './marks';
import { Checks } from './fields';

type Props = SectionProps<Sheet>;
type Save = (change: (entry: ArcanaMinorEntry) => void) => void;
const bookOf = (id: string) => MINOR_ARCANA.find((a) => a.id === id);

export default function MinorArcana({ record, up }: Props) {
  const list = record.data.arcanaMinor ?? [];
  const handleAdd = (arcanum: MinorArcanum) =>
    up((c) => {
      const now = (c.data.arcanaMinor ??= []);
      if (!now.some((a) => a.id === arcanum.id)) now.push(newMinorEntry(arcanum));
    });
  const handleRandom = () => {
    const free = MINOR_ARCANA.filter((a) => !list.some((x) => x.id === a.id));
    const arcanum = free[Math.floor(Math.random() * free.length)];
    if (arcanum) handleAdd(arcanum);
  };
  return (
    <>
      {!list.length && <EmptyState>No minor arcana yet. Add one when your character discovers an arcanum.</EmptyState>}
      <Items
        label="Minor arcana"
        items={list}
        name={(x) => bookOf(x.id)?.name ?? x.id}
        update={(change) => up((c) => void (c.data.arcanaMinor = editUnique(c.data.arcanaMinor, change)))}
      >
        {(x) => {
          const arcanum = bookOf(x.id);
          const save: Save = (change) =>
            up((c) => {
              const now = c.data.arcanaMinor?.find((a) => a.id === x.id);
              if (now) change(now);
            });
          return arcanum ? <Arcanum arcanum={arcanum} entry={x} save={save} /> : <Hint>This version cannot show it.</Hint>;
        }}
      </Items>
      <AddArcanum noun="minor arcana" all={MINOR_ARCANA} owned={list} onAdd={handleAdd} />
      <Action off={list.length >= MINOR_ARCANA.length && 'None left'} onPress={handleRandom}>
        Add a random minor arcanum
      </Action>
      <CustomArcana record={record} up={up} tab="minor" />
    </>
  );
}

type EntryProps = { arcanum: MinorArcanum; entry: ArcanaMinorEntry; save: Save };
function Arcanum({ arcanum, entry, save }: EntryProps) {
  const { marksTracker, requirements, requirementsDivider: divider } = arcanum;
  const keys = requirementKeys(arcanum);
  return (
    <>
      <Tagged weight={arcanum.weight} tags={arcanum.tags} />
      <Book>{arcanum.description}</Book>
      {marksTracker && (
        <>
          <Track
            label={marksTracker.label}
            value={entry.marksValue ?? 0}
            max={marksTracker.max}
            onChange={(n) => save((e) => void (e.marksValue = n))}
          />
          <Book>{requirements.join('\n\n')}</Book>
        </>
      )}
      {!marksTracker &&
        requirements.map((text, i) => (
          <Fragment key={i}>
            {divider?.index === i && <Hint>{divider.text}</Hint>}
            {keys[i]!.map((key, n) => (
              <Check
                key={key}
                selected={!!entry.requirementsChecked?.[key]}
                onChange={(v) => save((e) => void ((e.requirementsChecked ??= {})[key] = v))}
              >
                <Marked>{keys[i]!.length > 1 ? `${text} (${n + 1} of ${keys[i]!.length})` : text}</Marked>
              </Check>
            ))}
          </Fragment>
        ))}
      <Book>{arcanum.requirementsNote ?? ''}</Book>
      {isMinorUnlocked(arcanum, entry) && <Mystery arcanum={arcanum} entry={entry} save={save} />}
    </>
  );
}

/** The move that an unlocked arcanum gives. */
function Mystery({ arcanum: { move }, entry, save }: EntryProps) {
  const { tracker, statuses, notesField, follower } = move;
  return (
    <>
      <Name>{move.name}</Name>
      {move.subtitle && <Hint>{move.subtitle}</Hint>}
      {tracker && (
        <Track
          label={tracker.label}
          value={entry.trackerValue ?? 0}
          max={tracker.max}
          onChange={(n) => save((e) => void (e.trackerValue = n))}
        />
      )}
      {statuses && (
        <>
          <Hint>{statuses.label}</Hint>
          <Checks
            label={statuses.label}
            items={statuses.items}
            marks={entry.statusChecks}
            update={(change) => save((e) => change((e.statusChecks ??= {})))}
          />
        </>
      )}
      <Book>{move.text}</Book>
      {notesField && <Field label={notesField.label} area value={entry.notes ?? ''} onChange={(v) => save((e) => void (e.notes = v))} />}
      {follower && (
        <ArcanumFollower
          follower={follower}
          hp={entry.followerHp}
          onHp={(i, n) => save((e) => void ((e.followerHp ??= Array<number>(follower.hpCount ?? 1).fill(follower.hp ?? 0))[i] = n))}
          loyalty={entry.followerLoyalty}
          onLoyalty={(n) => save((e) => void (e.followerLoyalty = n))}
        />
      )}
    </>
  );
}
