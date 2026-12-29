import { forwardRef } from 'react';
import type { ReactNode, HTMLAttributes } from 'react';
import { cn } from '@dice-jar/browser';
import './Badge.css';

type BadgeVariant = 'status' | 'supplemental' | 'combination' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
type BadgeSize = 'sm' | 'md' | 'lg';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
}

const Badge = forwardRef<HTMLSpanElement, BadgeProps>(({ children, variant = 'status', size = 'sm', className, ...props }, ref) => {
  const cx = cn('badge', className);
  return (
    <span ref={ref} className={cx} data-variant={variant} data-size={size} {...props}>
      {children}
    </span>
  );
});

Badge.displayName = 'Badge';

export default Badge;
