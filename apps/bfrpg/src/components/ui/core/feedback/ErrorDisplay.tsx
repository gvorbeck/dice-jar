import type { ReactNode } from 'react';
import { cn } from '@dice-jar/browser';
import './ErrorDisplay.css';

interface ErrorDisplayProps {
  error?: string | ReactNode;
  className?: string;
}

export default function ErrorDisplay({ error, className }: ErrorDisplayProps) {
  if (!error) return null;

  const cx = cn('error-display', className);
  return (
    <div role="alert" className={cx}>
      {error}
    </div>
  );
}
