import { Button } from '@dice-jar/browser';
import { useCallback, useState, useEffect } from 'react';
import Modal from '@/components/modals/base/Modal';
import LanguageSelector from '@/components/features/character/creation/LanguageSelector';

import HorizontalRule from '@/components/ui/composite/HorizontalRule';
import type { Character } from '@/types';
import './LanguageEditModal.css';

interface LanguageEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  onCharacterChange: (character: Character) => void;
}

export default function LanguageEditModal({ isOpen, onClose, character, onCharacterChange }: LanguageEditModalProps) {
  // Local state for editing
  const [localCharacter, setLocalCharacter] = useState<Character>(character);

  // Reset local state when modal opens with new character data
  useEffect(() => {
    if (isOpen) {
      setLocalCharacter(character);
    }
  }, [isOpen, character]);

  const handleLocalCharacterChange = useCallback((updatedCharacter: Character) => {
    // Update local state only, don't save to Firebase yet
    setLocalCharacter(updatedCharacter);
  }, []);

  const handleSave = useCallback(() => {
    onCharacterChange(localCharacter);
    onClose();
  }, [localCharacter, onCharacterChange, onClose]);

  const handleCancel = useCallback(() => {
    // Close modal without saving
    onClose();
  }, [onClose]);

  return (
    <Modal isOpen={isOpen} onClose={handleCancel} title="Edit Languages" size="lg">
      <>
        <LanguageSelector inModal character={localCharacter} onCharacterChange={handleLocalCharacterChange} />

        <HorizontalRule className="language-rule" />

        {/* Modal Action Buttons */}
        <div className="modal__buttons" data-roomy role="group" aria-label="Modal actions">
          <Button size="md" variant="ghost" onPress={handleCancel}>
            Cancel
          </Button>
          <Button size="md" variant="primary" onPress={handleSave}>
            Save Changes
          </Button>
        </div>
      </>
    </Modal>
  );
}
