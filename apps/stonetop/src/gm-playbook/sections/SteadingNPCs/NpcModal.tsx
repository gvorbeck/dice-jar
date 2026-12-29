import { useState, useCallback, useId } from 'react';
import { Heading, Fieldset } from '@/ui';
import { Modal, Button, Field } from '@dice-jar/browser';
import { TagInput } from '@/ui/TagInput/TagInput';
import { Icon } from '@/ui';
import { randomNpcName } from '@/lib/npcNames';
import type { NpcRelationship } from '@/model';
import { NPC_TRAITS, EMPTY_FORM } from './npcData';
import type { NpcFormState, RelTarget } from './npcData';
import { RelationshipRepeater } from './RelationshipRepeater';
import { Select, type SelectGroup, type SelectOption } from '@dice-jar/browser';

interface NpcModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (form: NpcFormState) => void;
  initial?: NpcFormState | undefined;
  title: string;
  relationshipGroups: SelectGroup<RelTarget>[];
  placeOptions: SelectOption[];
}

const NO_PLACE = 'none';

export const NpcModal = ({ open, onClose, onSave, initial = EMPTY_FORM, title, relationshipGroups, placeOptions }: NpcModalProps) => {
  const headingId = useId();
  const [form, setForm] = useState<NpcFormState>(initial);

  const handleNameChange = useCallback((value: string) => {
    setForm((f) => ({ ...f, name: value }));
  }, []);

  const handlePronounsChange = useCallback((value: string) => {
    setForm((f) => ({ ...f, pronouns: value }));
  }, []);

  const handleOccupationChange = useCallback((value: string) => {
    setForm((f) => ({ ...f, occupation: value }));
  }, []);

  const handleNotesChange = useCallback((value: string) => {
    setForm((f) => ({ ...f, notes: value }));
  }, []);

  const handleTraitsChange = useCallback((traits: string[]) => {
    setForm((f) => ({ ...f, traits }));
  }, []);

  const handleTagsChange = useCallback((tags: string[]) => {
    setForm((f) => ({ ...f, tags }));
  }, []);

  const handlePlaceChange = useCallback((value: string) => {
    setForm((f) => ({ ...f, placeId: value === NO_PLACE ? '' : value }));
  }, []);

  const handleRelationshipsChange = useCallback((relationships: NpcRelationship[]) => {
    setForm((f) => ({ ...f, relationships }));
  }, []);

  const handleRandomName = useCallback(() => {
    setForm((f) => ({ ...f, name: randomNpcName() }));
  }, []);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!form.name.trim()) return;
      // A link to a place that is gone shows as "No place", so it is saved as none.
      onSave({ ...form, placeId: placeOptions.some((o) => o.value === form.placeId) ? form.placeId : '' });
      onClose();
    },
    [form, onSave, onClose, placeOptions],
  );

  // Escape and a press outside would drop edits with no way back, so only Cancel closes a changed form.
  const keepOrClose = () => {
    if (JSON.stringify(form) === JSON.stringify(initial)) onClose();
  };

  if (!open) return null;

  return (
    <Modal open={open} onClose={keepOrClose} aria-labelledby={headingId}>
      <Heading as="h2" size="sm" id={headingId}>
        {title}
      </Heading>
      <form onSubmit={handleSubmit} className="npc-modal-form">
        <Field
          label="Name *"
          value={form.name}
          onChange={handleNameChange}
          required
          slot={
            <Button
              variant="ghost"
              size="sm"
              type="button"
              icon={<Icon name="dice" size="small" />}
              onPress={handleRandomName}
              aria-label="Random name"
              className="npc-modal-dice-btn"
            />
          }
        />
        <Field label="Pronouns" value={form.pronouns} onChange={handlePronounsChange} placeholder="e.g. she/her" />
        <Field label="Occupation" value={form.occupation} onChange={handleOccupationChange} placeholder="e.g. farmer, smith, midwife" />
        <TagInput
          label="Traits"
          value={form.traits}
          onChange={handleTraitsChange}
          suggestions={NPC_TRAITS}
          placeholder="Type or pick a trait…"
        />
        <TagInput label="Tags" value={form.tags} onChange={handleTagsChange} placeholder="Type a tag, then press Enter…" />
        <Select
          label="Place"
          visible
          value={form.placeId || NO_PLACE}
          onChange={handlePlaceChange}
          options={[{ value: NO_PLACE, label: 'No place' }, ...placeOptions]}
        />
        <Fieldset legend="Relationships" className="col gap-2">
          <RelationshipRepeater relationships={form.relationships} groups={relationshipGroups} onChange={handleRelationshipsChange} />
        </Fieldset>
        <Field area label="Notes" value={form.notes} onChange={handleNotesChange} rows={3} placeholder="Other notes about this NPC" />
        <div className="npc-modal-form__actions">
          <Button variant="ghost" size="md" type="button" onPress={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="md" type="submit" disabled={!form.name.trim()}>
            Save NPC
          </Button>
        </div>
      </form>
    </Modal>
  );
};
