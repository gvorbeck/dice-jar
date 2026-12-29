// The minor arcana. The book text and the rules to unlock are in `rules/arcana/minor.ts` and `lib/minorArcana.ts`.
import { Fragment } from 'react';
import { EmptyState, Field, Hint } from '@dice-jar/browser';
import { Items, Row, type SectionProps } from '@dice-jar/app';
import { isMinorUnlocked, newMinorEntry, requirementKeys } from '@/lib/minorArcana';
import type { ArcanaMinorEntry, MinorArcanum } from '@/model';
import { MINOR_ARCANA } from '@/rules/arcana/minor';
import { AddArcanum, ArcanumFollower, CustomArcana, Tagged, Track } from './arcanum';
import type { Sheet } from './character';
import { IconButton } from './custom/IconButton';
import { Book, Name } from './custom/Rules';
import { editUnique } from './marks';
import { Boxes, Checks } from './custom/Checks';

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
      <Row>
        <AddArcanum kind="Minor" hint="e.g. scroll, wolf pelt, cave…" all={MINOR_ARCANA} owned={list} onAdd={handleAdd} />
        <IconButton icon="dice" side="right" label="Add a random minor arcanum" onPress={handleRandom} />
      </Row>
      {!list.length && !record.data.customArcana?.some((a) => a.tab === 'minor') && (
        <EmptyState>No minor arcana yet. Add one when your character discovers an arcanum.</EmptyState>
      )}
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
            <Boxes
              text={text}
              on={keys[i]!.map((key) => !!entry.requirementsChecked?.[key])}
              onChange={(n, v) => save((e) => void ((e.requirementsChecked ??= {})[keys[i]![n]!] = v))}
            />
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
    <Row className="mystery">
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
    </Row>
  );
}
