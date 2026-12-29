import { forwardRef } from 'react';
import { cn } from '@dice-jar/browser';
import './PageWrapper.css';

interface PageWrapperProps {
  children: React.ReactNode;
  className?: string;
}

const PageWrapper = forwardRef<HTMLDivElement, PageWrapperProps>(({ children, className }, ref) => {
  const cx = cn('page', className);
  return (
    <div ref={ref} className={cx}>
      {children}
    </div>
  );
});

PageWrapper.displayName = 'PageWrapper';

export default PageWrapper;
