import type { ReactNode } from 'react';
import { cn } from '@dice-jar/browser';
import { Typography } from '@/components/ui/core/display';
import './HeroSection.css';

interface HeroSectionProps {
  title: string;
  subtitle?: string;
  logo?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function HeroSection({ title, subtitle, logo, children, className }: HeroSectionProps) {
  const cx = cn('hero', className);
  return (
    <div className={cx}>
      <header className="hero__body">
        {logo && <div className="hero__logo">{logo}</div>}

        <div className="hero__title">
          <Typography variant="h1">{title}</Typography>
          <div className="hero__rule" />
        </div>

        {subtitle && (
          <Typography variant="body" color="secondary" className="hero__subtitle">
            {subtitle}
          </Typography>
        )}

        {children}
      </header>
    </div>
  );
}
