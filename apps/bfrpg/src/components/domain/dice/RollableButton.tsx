import { Button, type ButtonProps } from '@dice-jar/browser';
import { forwardRef } from 'react';
import { cn } from '@dice-jar/cn';
import { StatusDot } from '@/components/ui/composite';
import './RollableButton.css';

interface RollableButtonProps extends Omit<ButtonProps, 'children' | 'value'> {
  label: string;
  value: string | number;
  tooltip: string;
  size?: 'sm' | 'md' | 'lg';
}

const RollableButton = forwardRef<HTMLButtonElement, RollableButtonProps>(
  ({ label, value, tooltip, size = 'md', variant = 'ghost', className, ...props }, ref) => {
    const cx = cn('rollable', className);
    // A voice command says the words on the screen, so they are the name. The tooltip is the description.
    const name = `${label} ${value}`;
    return (
      <Button ref={ref} variant={variant} className={cx} data-size={size} title={tooltip} aria-label={name} role="button" {...props}>
        <div className="rollable__lead">
          <StatusDot size="xs" status="inactive" className="rollable__dot" ariaLabel="Rollable button indicator" />
          <span className="rollable__label">{label}</span>
        </div>{' '}
        <div className="rollable__value">{value}</div>
      </Button>
    );
  },
);

RollableButton.displayName = 'RollableButton';

export default RollableButton;
