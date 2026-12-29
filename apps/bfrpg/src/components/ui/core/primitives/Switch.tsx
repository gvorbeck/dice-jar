import { forwardRef, useId } from 'react';
import { Switch as AriaSwitch } from 'react-aria-components';
import { cn } from '@dice-jar/browser';
import './Switch.css';

interface SwitchProps {
  label: string;
  defaultActive?: boolean;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  helperText?: string;
  // lands on the RAC label, not the input, so don't wrap this in Field (its htmlFor needs a labelable element)
  id?: string;
  name?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

const Switch = forwardRef<HTMLLabelElement, SwitchProps>(
  (
    {
      label,
      defaultActive = false,
      checked,
      onCheckedChange,
      disabled = false,
      size = 'md',
      helperText,
      id: providedId,
      'aria-describedby': ariaDescribedBy,
      className = '',
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const switchId = providedId || generatedId;
    const helperTextId = helperText ? `${switchId}-helper` : undefined;

    const cx = cn('switch', className);
    return (
      <div className={cx} data-size={size}>
        <AriaSwitch
          ref={ref}
          id={switchId}
          {...(checked === undefined ? { defaultSelected: defaultActive } : { isSelected: checked })}
          {...(onCheckedChange && { onChange: onCheckedChange })}
          isDisabled={disabled}
          {...((ariaDescribedBy || helperTextId) && { 'aria-describedby': cn(ariaDescribedBy, helperTextId) })}
          className="switch__row"
          {...props}
        >
          <span className="switch__label">{label}</span>
          <div className="switch__track">
            <div className="switch__thumb" aria-hidden="true" />
          </div>
        </AriaSwitch>

        {helperText && (
          <div id={helperTextId} className="switch__help" role="note">
            {helperText}
          </div>
        )}
      </div>
    );
  },
);

Switch.displayName = 'Switch';

export default Switch;
