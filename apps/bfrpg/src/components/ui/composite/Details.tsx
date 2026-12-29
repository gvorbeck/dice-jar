import { forwardRef } from 'react';
import type { ReactNode } from 'react';
import { Typography } from '@/components/ui/core/display';
import { cn } from '@dice-jar/browser';
import './Details.css';

export interface DescriptionItem {
  label: ReactNode;
  children: ReactNode;
  span?: 1 | 2 | 3;
}

interface DetailsProps {
  items: DescriptionItem[];
  size?: 'sm' | 'md' | 'lg';
  layout?: 'horizontal' | 'vertical' | 'cards';
  className?: string;
}

const Details = forwardRef<HTMLDivElement, DetailsProps>(({ items, size = 'md', layout = 'vertical', className }, ref) => {
  const cx = cn('details', className);
  return (
    <div ref={ref} className={cx} data-size={size} data-layout={layout}>
      {items.map((item, index) => {
        if (layout === 'horizontal') {
          return (
            <div key={index} className="details__tile">
              <div className="details__accent" />
              <div>
                <div className="details__label">{item.label}</div>
                <div className="details__content">{item.children}</div>
              </div>
            </div>
          );
        }

        if (layout === 'cards') {
          return (
            <div key={index} className="details__card">
              <div className="details__card-head">
                <div className="details__card-dot" />
                <Typography variant="bodySmall" color="amber" weight="semibold" className="details__card-title">
                  {item.label}
                </Typography>
              </div>
              <div className="details__content">{item.children}</div>
            </div>
          );
        }

        return (
          <div key={index} className="details__row">
            <div className="details__row-lead">
              <div className="details__row-dot" />
              <span className="details__label">{item.label}</span>
            </div>
            <div className="details__content">{item.children}</div>
          </div>
        );
      })}
    </div>
  );
});

Details.displayName = 'Details';

export default Details;
