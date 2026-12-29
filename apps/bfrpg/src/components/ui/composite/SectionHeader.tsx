import type { ReactNode } from 'react';
import { cn } from '@dice-jar/browser';
import StatusDot from './StatusDot';
import type { StatusDotColor } from './StatusDot';
import './SectionHeader.css';

interface SectionHeaderProps {
  /** The words of the heading. A tooltip or a button goes in `tools`, so it is not read as part of them. */
  title: ReactNode;
  tools?: ReactNode;
  /** 3 to 5 for a section inside another. */
  level?: 2 | 3 | 4 | 5 | undefined;
  extra?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  dotColor?: StatusDotColor;
}

export default function SectionHeader({ title, tools, level = 2, extra, size = 'md', className, dotColor }: SectionHeaderProps) {
  const cx = cn('section-header', className);
  const Heading = `h${level}` as const;
  return (
    <div className={cx} data-size={size}>
      {title && (
        <div className="section-header__title">
          <StatusDot {...(dotColor && { color: dotColor })} ariaLabel="Section header indicator" />
          <Heading className="section-header__name">{title}</Heading>
          {tools}
        </div>
      )}
      {extra && <div className="section-header__extra">{extra}</div>}
    </div>
  );
}
