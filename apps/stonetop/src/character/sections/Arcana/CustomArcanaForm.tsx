import { clamp } from '@dice-jar/clamp';
import { useCallback, useId, useState } from 'react';
import { Modal, Button, Field, NumField } from '@dice-jar/browser';
import { CUSTOM_TRACK_MAX } from '@/lib/constants';
import { generateId } from '@/lib/id';
import { Heading, Icon, Stack } from '@/ui';
import type { CustomArcanum } from '@/model';

type PartKind = CustomArcanum['parts'][number]['kind'];

interface Draft {
  id: string;
  kind: PartKind;
  label: string;
  // List parts: see itemLines.
  itemsText: string;
  max: number;
}

// One checkbox for each non-empty line.
const itemLines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');

const KIND_NAMES: Record<PartKind, string> = { text: 'Text box', list: 'Checkbox list', track: 'Checkbox track' };

interface CustomArcanaFormProps {
  open: boolean;
  tab: CustomArcanum['tab'];
  onClose: () => void;
  onCreate: (arcanum: CustomArcanum) => void;
}

export const CustomArcanaForm = ({ open, tab, onClose, onCreate }: CustomArcanaFormProps) => {
  const headingId = useId();
  const [name, setName] = useState('');
  const [tags, setTags] = useState('');
  const [description, setDescription] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>([]);

  const reset = useCallback(() => {
    setName('');
    setTags('');
    setDescription('');
    setDrafts([]);
  }, []);

  const handleClose = useCallback(() => {
    reset();
    onClose();
  }, [reset, onClose]);

  const addPart = (kind: PartKind) => setDrafts((d) => [...d, { id: generateId(), kind, label: '', itemsText: '', max: 3 }]);
  const editPart = (id: string, patch: Partial<Draft>) => setDrafts((d) => d.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const removePart = (id: string) => setDrafts((d) => d.filter((p) => p.id !== id));

  // A part with no label has no name for a screen reader, and a list with no lines has nothing to check.
  const partsValid = drafts.every((p) => p.label.trim() !== '' && (p.kind !== 'list' || itemLines(p.itemsText).length > 0));
  const canCreate = name.trim() !== '' && partsValid;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate) return;
    onCreate({
      id: generateId(),
      tab,
      name: name.trim(),
      ...(tags.trim() !== '' && { tags: tags.trim() }),
      description: description.trim(),
      parts: drafts.map((p) => {
        const label = p.label.trim();
        if (p.kind === 'text') return { id: p.id, kind: 'text', label, value: '' };
        // Enter can submit before the number box clamps its value on blur.
        if (p.kind === 'track')
          return { id: p.id, kind: 'track', label, max: clamp(Math.round(p.max) || 1, 1, CUSTOM_TRACK_MAX), value: 0 };
        const items = itemLines(p.itemsText).map((text) => ({ id: generateId(), text, checked: false }));
        return { id: p.id, kind: 'list', label, items };
      }),
    });
    reset();
  };

  return (
    <Modal open={open} onClose={handleClose} aria-labelledby={headingId}>
      <form onSubmit={handleSubmit}>
        <Stack gap={3}>
          <Heading as="h2" size="md" id={headingId}>
            Create custom arcanum
          </Heading>
          <Field label="Name" value={name} onChange={setName} />
          <Field label="Tags" hint="Optional, for example: fragile, magical" value={tags} onChange={setTags} />
          <Field label="Description" hint="Bold and italic only" area rows={4} value={description} onChange={setDescription} />
          {drafts.map((p) => (
            <div key={p.id} className="custom-arcana-form__part">
              <Field label={`${KIND_NAMES[p.kind]} label`} value={p.label} onChange={(label) => editPart(p.id, { label })} />
              {p.kind === 'list' && (
                <Field
                  label="Checkboxes"
                  hint="One line for each checkbox"
                  area
                  rows={3}
                  value={p.itemsText}
                  onChange={(itemsText) => editPart(p.id, { itemsText })}
                />
              )}
              {p.kind === 'track' && (
                <NumField
                  label="Number of checkboxes"
                  min={1}
                  max={CUSTOM_TRACK_MAX}
                  value={p.max}
                  onChange={(max) => editPart(p.id, { max })}
                />
              )}
              <Button
                variant="ghost"
                size="sm"
                icon={<Icon name="trash" size="small" />}
                aria-label={`Remove ${KIND_NAMES[p.kind].toLowerCase()}`}
                onPress={() => removePart(p.id)}
              />
            </div>
          ))}
          <div className="row gap-2">
            {(Object.keys(KIND_NAMES) as PartKind[]).map((kind) => (
              <Button key={kind} variant="secondary" size="sm" icon={<Icon name="plus" size="small" />} onPress={() => addPart(kind)}>
                {KIND_NAMES[kind]}
              </Button>
            ))}
          </div>
          <div className="add-arcana-modal__actions">
            <Button size="md" variant="secondary" onPress={handleClose}>
              Cancel
            </Button>
            <Button size="md" variant="primary" type="submit" disabled={!canCreate}>
              Create
            </Button>
          </div>
        </Stack>
      </form>
    </Modal>
  );
};
