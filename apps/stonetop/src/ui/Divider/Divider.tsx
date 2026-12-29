import { cn } from '@dice-jar/browser';

export const Divider = ({ className }: { className?: string }) => {
  const cx = cn('divider', className);
  return <hr className={cx} />;
};
