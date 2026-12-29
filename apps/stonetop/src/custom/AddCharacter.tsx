import { useState } from 'react';
import { Button, Select } from '@dice-jar/browser';
import type { StartProps } from '@dice-jar/app';
import { PLAYBOOKS } from '@/lib/constants';
import { Dialog } from './Dialog';

/** Asks which playbook the new character has. A party has one of each. */
export default function AddCharacter({ starts, busy, error, onStart, onCancel }: StartProps) {
  const [playbook, setPlaybook] = useState('');
  return (
    <Dialog title="Add Character" onClose={onCancel}>
      <Select
        visible
        label="Playbook"
        options={starts}
        value={playbook}
        onChange={setPlaybook}
        placeholder="Choose a playbook…"
        disabled={busy}
      />
      {playbook && <p className="about">{PLAYBOOKS.find((p) => p.value === playbook)?.description}</p>}
      {error}
      <div className="confirm__actions">
        <Button variant="secondary" size="md" onPress={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="primary" size="md" onPress={() => onStart(playbook)} disabled={!playbook || busy}>
          {busy ? 'Adding…' : 'Add Character'}
        </Button>
      </div>
    </Dialog>
  );
}
