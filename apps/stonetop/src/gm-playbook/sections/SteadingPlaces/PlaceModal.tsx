import { useState, useCallback, useId } from 'react';
import { Heading } from '@/ui';
import { Modal, Button, Field } from '@dice-jar/browser';
import { TagInput } from '@/ui/TagInput/TagInput';
import { EMPTY_PLACE_FORM, type PlaceFormState } from './placeData';

interface PlaceModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (form: PlaceFormState) => void;
  initial?: PlaceFormState | undefined;
  title: string;
}

export const PlaceModal = ({ open, onClose, onSave, initial = EMPTY_PLACE_FORM, title }: PlaceModalProps) => {
  const headingId = useId();
  const [form, setForm] = useState<PlaceFormState>(initial);

  const handleNameChange = useCallback((name: string) => setForm((f) => ({ ...f, name })), []);
  const handleTagsChange = useCallback((tags: string[]) => setForm((f) => ({ ...f, tags })), []);
  const handleNotesChange = useCallback((notes: string) => setForm((f) => ({ ...f, notes })), []);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!form.name.trim()) return;
      onSave(form);
      onClose();
    },
    [form, onSave, onClose],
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
      <form onSubmit={handleSubmit} className="place-modal-form">
        <Field label="Name *" value={form.name} onChange={handleNameChange} required />
        <TagInput label="Tags" value={form.tags} onChange={handleTagsChange} placeholder="Type a tag, then press Enter…" />
        <Field area label="Notes" value={form.notes} onChange={handleNotesChange} rows={3} placeholder="Other notes about this place" />
        <div className="place-modal-form__actions">
          <Button variant="ghost" size="md" type="button" onPress={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="md" type="submit" disabled={!form.name.trim()}>
            Save place
          </Button>
        </div>
      </form>
    </Modal>
  );
};
