import { Icon } from '@/components/ui';
import { useState } from 'react';
import { Modal } from '@/components/modals';
import { TextInput, FormField } from '@/components/ui/core/primitives';
import { rollNotation } from '@dice-jar/dice';
import { useToast, Button } from '@dice-jar/browser';
import './DiceRollerModal.css';

interface DiceRollerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function DiceRollerModal({ isOpen, onClose }: DiceRollerModalProps) {
  const [diceNotation, setDiceNotation] = useState('');
  const { addToast } = useToast();

  const handleRoll = async () => {
    if (!diceNotation.trim()) {
      addToast('Please enter dice notation (e.g., 3d6, 1d20+5)', 'error');
      return;
    }

    const formula = diceNotation.trim();
    const parsed = rollNotation(formula);
    if (!parsed.ok) {
      addToast(parsed.error, 'error');
      return;
    }
    const result = parsed.outcome;

    addToast(`Roll result: ${result.total} (${formula}: ${result.breakdown})`, 'success', true);

    // Clear the input after successful roll
    setDiceNotation('');
  };

  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleRoll();
    }
  };

  const handleClose = () => {
    setDiceNotation('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Dice Roller" size="md">
      <div className="modal__stack">
        <FormField label="Dice Notation" hint="Examples: 1d20, 3d6+2, 4d6dl1 (drop lowest), 2d20kh1 (keep highest)">
          <TextInput
            value={diceNotation}
            onChange={setDiceNotation}
            onKeyDown={handleKeyPress}
            placeholder="e.g., 3d6, 1d20+5, 4d6dl1"
            aria-label="Enter dice notation"
          />
        </FormField>

        <div className="dice-roll-actions modal__actions">
          <Button size="md" variant="secondary" onPress={handleClose}>
            Cancel
          </Button>
          <Button size="md" variant="primary" onPress={handleRoll} disabled={!diceNotation.trim()} icon={<Icon name="dice" size="sm" />}>
            Roll
          </Button>
        </div>
      </div>
    </Modal>
  );
}
