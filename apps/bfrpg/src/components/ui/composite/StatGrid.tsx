import type { ReactNode } from 'react';
import { Card } from '@/components/ui/core/display';
import { cn } from '@dice-jar/browser';
import './StatGrid.css';

interface StatItem {
  label: string;
  value: string | number;
  modifier?: string | number;
  icon?: ReactNode;
}

interface StatGridProps {
  stats: StatItem[];
  variant?: 'ability' | 'equipment' | 'summary';
  className?: string;
}

export function StatGrid({ stats, variant = 'ability', className }: StatGridProps) {
  const cx = cn('stat__grid', className);
  return (
    <div className={cx} data-variant={variant}>
      {stats.map((stat, index) => {
        const content = (
          <>
            {stat.icon && variant === 'equipment' && (
              <div className="stat__head">
                {stat.icon}
                <div className="stat__label">{stat.label}</div>
              </div>
            )}
            {!stat.icon && <div className="stat__label">{variant === 'ability' ? stat.label.slice(0, 3) : stat.label}</div>}
            <div className="stat__value">
              {(typeof stat.value === 'number' && stat.value > 0) || typeof stat.value === 'string' ? stat.value : '—'}
            </div>
            {stat.modifier !== undefined && (
              <div className="stat__modifier">
                {typeof stat.modifier === 'number' && stat.modifier >= 0 ? '+' : ''}
                {stat.modifier}
              </div>
            )}
          </>
        );

        return variant === 'summary' ? (
          <div key={`${stat.label}-${index}`} className="stat">
            {content}
          </div>
        ) : (
          <Card key={`${stat.label}-${index}`} variant="success" size="compact" className="stat">
            {content}
          </Card>
        );
      })}
    </div>
  );
}
