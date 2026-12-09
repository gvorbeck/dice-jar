import { memo } from 'react';
import { EmptyState } from '@dice-jar/browser';
import { Typography } from '@/components/ui/core/display';
import { Icon } from '@/components/ui/core/display';
import './GameSheetEmptyState.css';

interface GameSheetEmptyStateProps {
  gameName?: string;
}

export const GameSheetEmptyState = memo(({ gameName }: GameSheetEmptyStateProps) => (
  <EmptyState
    className="game-ready"
    icon={<Icon name="dice" size="xl" aria-label="Game dice" />}
    title={
      <Typography variant="h2" as="h2" weight="bold">
        Ready to Play{gameName ? ` ${gameName}` : ''}!
      </Typography>
    }
  >
    <Typography variant="body" color="secondary">
      This game is set up and ready. Players and combatants will appear here once added.
    </Typography>
  </EmptyState>
));

GameSheetEmptyState.displayName = 'GameSheetEmptyState';
