import type { ReactNode } from 'react';
import { cn } from '@dice-jar/cn';
import { Badge, Typography } from '@/components/ui/core/display';
import './InfoCardHeader.css';

interface InfoCardHeaderProps {
  icon: ReactNode;
  title: string;
  badge?: {
    text: string;
    variant?: 'supplemental' | 'status' | 'warning';
  };
  iconSize?: 'sm' | 'md' | 'lg';
  /** Space below the header: snug (0.75rem), normal (1rem) or roomy (1.5rem) */
  spacing?: 'snug' | 'normal' | 'roomy';
  className?: string;
  /** 3 where the card sits right under a level 2 heading. */
  level?: 3 | 4 | undefined;
}

export default function InfoCardHeader({
  icon,
  title,
  badge,
  iconSize = 'md',
  spacing = 'snug',
  className,
  level = 4,
}: InfoCardHeaderProps) {
  const cx = cn('info-card-header', className);
  return (
    <div className={cx} data-spacing={spacing}>
      <div className="info-card-icon" data-size={iconSize}>
        {icon}
      </div>
      <Typography variant="h5" as={`h${level}`} weight="semibold" className="info-card-title">
        {title}
      </Typography>
      {badge && <Badge variant={badge.variant || 'supplemental'}>{badge.text}</Badge>}
    </div>
  );
}
