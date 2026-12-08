import { Button } from '@dice-jar/browser';

import './LevelUp.css';

interface ActionButtonsProps {
  canLevelUp: boolean;
  hasRequiredXP: boolean;
  isProcessing: boolean;
  onClose: () => void;
  onLevelUp: () => void;
}

export default function ActionButtons({ canLevelUp, hasRequiredXP, isProcessing, onClose, onLevelUp }: ActionButtonsProps) {
  return (
    <div className="levelup-actions">
      <Button size="md" variant="secondary" onPress={onClose} disabled={isProcessing}>
        Cancel
      </Button>
      <Button
        size="md"
        variant="primary"
        onPress={onLevelUp}
        disabled={!canLevelUp || isProcessing}
        loading={isProcessing}
        loadingText="Leveling up..."
        className="levelup-confirm"
      >
        {hasRequiredXP ? 'Level Up!' : 'Not Ready'}
      </Button>
    </div>
  );
}
