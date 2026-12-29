import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/core/display/Icon';
import List, { ListItem } from './List';
import { cn } from '@dice-jar/browser';
import './Breadcrumb.css';

interface BreadcrumbItem {
  label: string;
  href?: string;
  current?: boolean;
  icon?: ReactNode;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  separator?: ReactNode;
  className?: string;
}

function Breadcrumb({ items, separator, className }: BreadcrumbProps) {
  // Default separator with proper spacing and styling
  const defaultSeparator = <Icon name="chevron-right" size="sm" aria-hidden={true} />;

  const sep = separator || defaultSeparator;

  const cx = cn('crumbs', className);
  return (
    <nav role="navigation" aria-label="Breadcrumb" className={cx}>
      <List variant="breadcrumb" role="list">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const isCurrent = item.current || isLast;

          return (
            <ListItem key={`${item.label}-${index}`} className="crumb">
              {/* Breadcrumb item */}
              <div className="crumb__body">
                {item.icon && (
                  <span className="crumb__icon" aria-hidden="true">
                    {item.icon}
                  </span>
                )}

                {isCurrent ? (
                  <span className="crumb__current" aria-current="page">
                    {item.label}
                  </span>
                ) : item.href ? (
                  <Link to={item.href} className="crumb__link">
                    {item.label}
                  </Link>
                ) : (
                  <span className="crumb__text">{item.label}</span>
                )}
              </div>

              {/* Separator - only show if not the last item */}
              {!isLast && (
                <span className="crumb__sep" aria-hidden="true">
                  {sep}
                </span>
              )}
            </ListItem>
          );
        })}
      </List>
    </nav>
  );
}

export default Breadcrumb;
