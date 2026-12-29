import { memo } from 'react';
import { cn } from '@dice-jar/browser';
import './HorizontalRule.css';

interface HorizontalRuleProps {
  className?: string;
}

function HorizontalRuleComponent({ className }: HorizontalRuleProps) {
  const cx = cn('hr', className);
  return <div className={cx} />;
}

const HorizontalRule = memo(HorizontalRuleComponent);
export default HorizontalRule;
