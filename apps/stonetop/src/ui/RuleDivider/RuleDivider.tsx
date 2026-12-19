import { cn } from '@dice-jar/cn';

interface RuleDividerProps {
  className?: string;
}

export const RuleDivider = ({ className }: RuleDividerProps) => {
  const cx = cn('rule-divider', className);
  return (
    <div className={cx}>
      <span className="rule-divider__diamond" />
    </div>
  );
};
