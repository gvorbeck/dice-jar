import type { ReactNode } from 'react';
import { cn } from '@dice-jar/cn';
import StatusDot from './StatusDot';
import type { StatusDotColor } from './StatusDot';
import './SectionHeader.css';

interface SectionHeaderProps {
  title: ReactNode;
  extra?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  dotColor?: StatusDotColor;
}

export default function SectionHeader({ title, extra, size = 'md', className, dotColor }: SectionHeaderProps) {
  const cx = cn('section-header', className);
  return (
    <div className={cx} data-size={size}>
      {title && (
        <div className="section-header__title">
          <StatusDot {...(dotColor && { color: dotColor })} ariaLabel="Section header indicator" />
          <h2 className="section-header__name">{title}</h2>
        </div>
      )}
      {extra && <div className="section-header__extra">{extra}</div>}
    </div>
  );
}
