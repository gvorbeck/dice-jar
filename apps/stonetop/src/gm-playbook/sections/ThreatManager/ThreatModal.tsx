import { useState, useCallback, useId } from 'react';
import { Heading } from '@/ui';
import { Modal, Button, Field, Select } from '@dice-jar/browser';
import { generateId } from '@/lib/id';
import { THREAT_TRACKERS, THREAT_TYPES } from '@/rules/threats';
import type { Threat, ThreatTracker, ThreatType } from '@/model';

interface ThreatModalProps {
  onClose: () => void;
  onSave: (threat: Threat) => void;
}

export const TYPE_OPTIONS = THREAT_TYPES.map((t) => ({ value: t.id, label: t.label }));
export const TRACKER_OPTIONS = THREAT_TRACKERS.map((t) => ({ value: t.id, label: t.label }));

// Mounted only while open, so each opening starts with a blank form.
export const ThreatModal = ({ onClose, onSave }: ThreatModalProps) => {
  const headingId = useId();
  const [name, setName] = useState('');
  const [type, setType] = useState<ThreatType>('villain');
  const [tracker, setTracker] = useState<ThreatTracker>('nearby');

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!name.trim()) return;
      onSave({ id: generateId(), name: name.trim(), type, tracker });
      onClose();
    },
    [name, type, tracker, onSave, onClose],
  );

  return (
    <Modal open onClose={onClose} aria-labelledby={headingId}>
      <Heading as="h2" size="sm" id={headingId}>
        Add threat
      </Heading>
      <form onSubmit={handleSubmit} className="threat-modal__form">
        <Field label="Name *" value={name} onChange={setName} max={200} required />
        <Select label="Type" visible value={type} onChange={setType} options={TYPE_OPTIONS} />
        <Select label="Tracker" visible value={tracker} onChange={setTracker} options={TRACKER_OPTIONS} />
        <div className="threat-modal__actions">
          <Button variant="ghost" size="md" type="button" onPress={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="md" type="submit" disabled={!name.trim()}>
            Save threat
          </Button>
        </div>
      </form>
    </Modal>
  );
};
