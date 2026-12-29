import type { ReactNode } from 'react';
import { Typography } from '@/components/ui/core/display';
import { cn } from '@dice-jar/browser';
import './TextHeader.css';

interface TextHeaderProps {
  children: ReactNode;
  as?: 'span' | 'h1' | 'h3' | 'h5' | 'h6'; // a title inside a button is no heading, a page's only title is the main one
  variant?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  size?: 'sm' | 'md' | 'lg';
  underlined?: boolean;
  className?: string;
  id?: string;
}

export const TextHeader = ({ children, as, variant = 'h4', size = 'md', underlined = true, className, id }: TextHeaderProps) => {
  const cx = cn('text-header', className);
  return (
    <Typography variant={variant} as={as ?? variant} className={cx} data-size={size} data-underlined={underlined || undefined} id={id}>
      {children}
    </Typography>
  );
};

TextHeader.displayName = 'TextHeader';
