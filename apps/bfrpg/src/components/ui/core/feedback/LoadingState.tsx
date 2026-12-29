import { memo } from 'react';
import { cn } from '@dice-jar/browser';
import { Typography } from '@/components/ui/core/display';
import './LoadingState.css';

interface LoadingStateProps {
  message?: string;
  isUpdating?: boolean;
  variant?: 'page' | 'inline' | 'overlay';
  className?: string;
}

export const LoadingState = memo(({ message = 'Loading...', variant = 'page', className }: LoadingStateProps) => {
  const cx = cn('loading', variant !== 'overlay' && className);
  return (
    <div className="loading__wrap" data-variant={variant} role="status" aria-live="polite">
      <div className={cx} data-variant={variant}>
        <div className="loading__spinner" aria-hidden="true" />
        <Typography variant="body">{message}</Typography>
      </div>
    </div>
  );
});

LoadingState.displayName = 'LoadingState';
