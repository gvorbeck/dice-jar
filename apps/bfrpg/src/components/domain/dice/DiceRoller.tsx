import { Suspense } from 'react';
import { Icon } from '@/components/ui';
import { FloatingActionButton } from '@/components/ui/core/primitives/FloatingActionButton';
import { DiceRollerModal } from '@/components/modals/LazyModals';
import { useModal } from '@/hooks/ui/useModal';

/** The dice button in the corner of a sheet, and the window that it opens. */
export default function DiceRoller({ disabled }: { disabled?: boolean | undefined }) {
  const { isOpen, open, close } = useModal();

  return (
    <>
      <div className="fab__corner">
        <FloatingActionButton
          onClick={open}
          aria-label="Open dice roller"
          tooltip="Roll Dice"
          variant="primary"
          size="md"
          disabled={disabled}
        >
          <Icon name="dice" size="lg" aria-hidden={true} />
        </FloatingActionButton>
      </div>
      {/* Its own boundary, so the page does not blank while the window's code loads. */}
      <Suspense fallback={null}>
        <DiceRollerModal isOpen={isOpen} onClose={close} />
      </Suspense>
    </>
  );
}
