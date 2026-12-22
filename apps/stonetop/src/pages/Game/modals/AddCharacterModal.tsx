import { useState, useCallback, useId, useMemo } from 'react';
import { Heading, Text } from '@/ui';
import { useToast, Modal, Button } from '@dice-jar/browser';
import { PLAYBOOKS, getPlaybook } from '@/lib/constants';
import type { Character, PlaybookType } from '@/model';
import { Select } from '@dice-jar/browser';

interface AddCharacterModalProps {
  open: boolean;
  onClose: () => void;
  existingPlaybooks: PlaybookType[];
  onAdd: (character: Character) => Promise<void>;
}

export const AddCharacterModal = ({ open, onClose, existingPlaybooks, onAdd }: AddCharacterModalProps) => {
  const headingId = useId();
  const { addToast } = useToast();
  const [playbook, setPlaybook] = useState<PlaybookType | ''>('');
  // The parent mounts this modal only while open, so `adding` resets naturally on
  // each open — no reset effect needed.
  const [adding, setAdding] = useState(false);

  const handleClose = useCallback(() => {
    setPlaybook('');
    onClose();
  }, [onClose]);

  const handlePlaybookChange = useCallback((value: PlaybookType) => setPlaybook(value), []);

  const handleAdd = useCallback(async () => {
    if (!playbook) return;
    const selectedLabel = getPlaybook(playbook)?.label ?? playbook;
    // The playbook as id lets the server hold one of each.
    const character = { id: playbook, name: selectedLabel, playbook, level: 1, data: { statLevel: '1' } };
    setAdding(true);
    try {
      await onAdd(character);
      setAdding(false);
      handleClose();
    } catch {
      setAdding(false);
      addToast('Failed to add character. Please try again.', 'error');
    }
  }, [playbook, handleClose, onAdd, addToast]);

  const availablePlaybooks = useMemo(() => PLAYBOOKS.filter((p) => !existingPlaybooks.includes(p.value)), [existingPlaybooks]);
  const selectedPlaybook = useMemo(() => (playbook ? getPlaybook(playbook) : undefined), [playbook]);

  return (
    <Modal open={open} onClose={handleClose} aria-labelledby={headingId}>
      <Heading as="h2" size="md" id={headingId}>
        Add Character
      </Heading>
      <Select
        id="playbook-select"
        visible
        label="Playbook"
        options={availablePlaybooks}
        value={playbook}
        onChange={handlePlaybookChange}
        placeholder="Choose a playbook…"
        disabled={adding}
      />
      {selectedPlaybook && (
        <Text color="muted" className="add-character-modal-description">
          {selectedPlaybook.description}
        </Text>
      )}
      <div className="flex gap-3 end">
        <Button type="button" variant="secondary" onPress={handleClose} size="md" disabled={adding}>
          Cancel
        </Button>
        <Button variant="primary" type="button" onPress={handleAdd} size="md" disabled={!playbook || adding}>
          {adding ? 'Adding…' : 'Add Character'}
        </Button>
      </div>
    </Modal>
  );
};
