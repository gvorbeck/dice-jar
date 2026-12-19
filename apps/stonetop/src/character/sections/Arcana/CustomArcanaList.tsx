import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Button, Field, useUndoToast } from '@dice-jar/browser';
import { Checkbox, Icon, Text } from '@/ui';
import { parseMarkdown } from '@/lib/parseMarkdown';
import type { CustomArcanum, CustomArcanumPart } from '@/model';
import { ArcanaCardHeader } from './ArcanaCardHeader';
import { ArcanaTrackerRow } from './ArcanaTrackerRow';
import { CustomArcanaForm } from './CustomArcanaForm';

interface CustomArcanaListProps {
  tab: CustomArcanum['tab'];
  arcana: CustomArcanum[];
  // Takes an updater so a quick second change builds on the first. A removal names its id for the merge.
  save: (update: (current: CustomArcanum[]) => CustomArcanum[], removedId?: string) => Promise<void>;
}

// Typing stays local and saves on blur, so a note does not write to Firestore on every key.
// A value that arrives from another device replaces the draft, as MinorArcanaCard's NotesField does.
const TextPart = ({ label, value, onCommit }: { label: string; value: string; onCommit: (value: string) => void }) => {
  const [draft, setDraft] = useState(value);
  const lastSaved = useRef(value);
  useEffect(() => {
    if (value === lastSaved.current) return;
    lastSaved.current = value;
    setDraft(value);
  }, [value]);
  const commit = () => {
    if (draft === lastSaved.current) return;
    lastSaved.current = draft;
    onCommit(draft);
  };
  return <Field area label={label} rows={3} value={draft} onChange={setDraft} onBlur={commit} />;
};

// `change` takes a function of the stored part, so an edit builds on the latest value and not on this render's copy.
const renderPart = (part: CustomArcanumPart, change: (update: (stored: CustomArcanumPart) => CustomArcanumPart) => void) => {
  if (part.kind === 'text') {
    return (
      <TextPart
        key={part.id}
        label={part.label}
        value={part.value}
        onCommit={(value) => change((p) => (p.kind === 'text' ? { ...p, value } : p))}
      />
    );
  }
  if (part.kind === 'track') {
    return (
      <ArcanaTrackerRow
        key={part.id}
        label={part.label}
        total={part.max}
        checked={part.value}
        onChange={(value) => change((p) => (p.kind === 'track' ? { ...p, value } : p))}
      />
    );
  }
  return (
    <div key={part.id} className="col gap-2">
      <Text font="serif" weight="bold">
        {part.label}
      </Text>
      {part.items.map((item) => {
        const handleToggle = (e: ChangeEvent<HTMLInputElement>) => {
          const checked = e.target.checked;
          change((p) => (p.kind === 'list' ? { ...p, items: p.items.map((i) => (i.id === item.id ? { ...i, checked } : i)) } : p));
        };
        return <Checkbox key={item.id} label={item.text} checked={item.checked} onChange={handleToggle} />;
      })}
    </div>
  );
};

export const CustomArcanaList = ({ tab, arcana, save }: CustomArcanaListProps) => {
  const [formOpen, setFormOpen] = useState(false);
  const undoToast = useUndoToast();
  const mine = arcana.filter((a) => a.tab === tab);

  const handleCreate = useCallback(
    (arcanum: CustomArcanum) => {
      save((current) => [...current, arcanum]);
      setFormOpen(false);
    },
    [save],
  );

  const changePart = (arcanumId: string, partId: string, update: (stored: CustomArcanumPart) => CustomArcanumPart) =>
    save((current) =>
      current.map((a) => (a.id === arcanumId ? { ...a, parts: a.parts.map((p) => (p.id === partId ? update(p) : p)) } : a)),
    );

  // Saved without the removed id, so the merge accepts the card again; it comes back last, not in its old place.
  const handleRemove = (removed: CustomArcanum) => {
    const removal = save((current) => current.filter((c) => c.id !== removed.id), removed.id);
    // Undo waits for the removal, so the two writes do not read the same stored list and lose the restored card.
    undoToast(
      `Removed ${removed.name}`,
      () => void removal.then(() => save((current) => (current.some((c) => c.id === removed.id) ? current : [...current, removed]))),
    );
  };

  return (
    <div className="col gap-4">
      <div className="row gap-2">
        <Button variant="secondary" size="sm" icon={<Icon name="plus" size="small" />} onPress={() => setFormOpen(true)}>
          Create custom arcanum
        </Button>
      </div>
      {mine.map((a) => (
        <div key={a.id} className="custom-arcanum">
          <ArcanaCardHeader id={a.id} name={a.name} tags={a.tags} onRemove={() => handleRemove(a)} />
          {a.description !== '' && <div className="col gap-2">{parseMarkdown(a.description)}</div>}
          {a.parts.map((p) => renderPart(p, (update) => changePart(a.id, p.id, update)))}
        </div>
      ))}
      <CustomArcanaForm
        key={formOpen ? 'open' : 'closed'}
        open={formOpen}
        tab={tab}
        onClose={() => setFormOpen(false)}
        onCreate={handleCreate}
      />
    </div>
  );
};
