import { useCallback } from 'react';
import { FloatingActionButton } from '@/components/ui/core/primitives/FloatingActionButton';
import { DiceRollerModal } from '@/components/modals/LazyModals';
import { Icon } from '@/components/ui';
import { useModal } from '../ui/useModal';

interface UseDiceRollerReturn {
  isOpen: boolean;
  openRoller: () => void;
  closeRoller: () => void;
  DiceRollerFAB: React.ComponentType<{ disabled?: boolean }>;
  DiceRollerModal: React.ComponentType;
}

export function useDiceRoller(): UseDiceRollerReturn {
  const { isOpen, open: openRoller, close: closeRoller } = useModal();

  const DiceRollerFAB = useCallback(
    ({ disabled }: { disabled?: boolean }) => (
      <div className="fab__corner">
        <FloatingActionButton
          onClick={openRoller}
          aria-label="Open dice roller"
          tooltip="Roll Dice"
          variant="primary"
          size="md"
          disabled={disabled}
        >
          <Icon name="dice" size="lg" aria-hidden={true} />
        </FloatingActionButton>
      </div>
    ),
    [openRoller],
  );

  const DiceRollerModalComponent = useCallback(() => <DiceRollerModal isOpen={isOpen} onClose={closeRoller} />, [isOpen, closeRoller]);

  return {
    isOpen,
    openRoller,
    closeRoller,
    DiceRollerFAB,
    DiceRollerModal: DiceRollerModalComponent,
  };
}
