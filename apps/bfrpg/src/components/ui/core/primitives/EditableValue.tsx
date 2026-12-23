import { useState, useRef, useEffect, forwardRef } from 'react';
import { NumField } from '@dice-jar/browser';
import { Icon } from '@/components/ui/core/display/Icon';
import { cn } from '@dice-jar/cn';
import './EditableValue.css';

interface EditableValueProps {
  /** Current value */
  value: number;
  /** Called when value changes */
  onChange?: (value: number) => void;
  /** Minimum allowed value */
  minValue?: number;
  /** Maximum allowed value */
  maxValue?: number;
  /** Takes a fraction */
  decimals?: boolean;
  /** Whether editing is enabled */
  editable?: boolean;
  /** Display format when not editing */
  displayValue?: string | number;
  /** CSS classes for the display container */
  displayClassName?: string;
  /** CSS classes for the edit input */
  inputClassName?: string;
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Accessibility label */
  ariaLabel?: string;
  /** Show edit icon on hover */
  showEditIcon?: boolean;
  /** Additional props for the display element */
  displayProps?: React.HTMLAttributes<HTMLDivElement>;
}

const EditableValue = forwardRef<HTMLDivElement, EditableValueProps>(
  (
    {
      value,
      onChange,
      minValue = 0,
      maxValue = 999999,
      decimals = false,
      editable = false,
      displayValue,
      displayClassName,
      inputClassName,
      size = 'md',
      ariaLabel,
      showEditIcon = true,
      displayProps = {},
    },
    ref,
  ) => {
    const [isEditing, setIsEditing] = useState(false);
    // The value the box opened with, or the one typed since: a change from elsewhere must not replace the typed text.
    // shortcut: retyping the opened value after such a change saves nothing, compare with `value` on close if players report it.
    const [held, setHeld] = useState(value);
    const inputRef = useRef<HTMLInputElement>(null);

    // Auto-focus and select when entering edit mode
    useEffect(() => {
      if (isEditing && inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select();
      }
    }, [isEditing]);

    const startEditing = () => {
      setHeld(value);
      setIsEditing(true);
    };

    const handleClick = () => {
      if (editable) {
        startEditing();
      }
    };

    const handleChange = (next: number) => {
      setHeld(next);
      onChange?.(next);
      // The caller turns a part into other coins, so the box must not save the same part again.
      if (!Number.isInteger(next)) setIsEditing(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (editable && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startEditing();
      }
    };

    const handleInputKeyDown = (event: React.KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === 'Escape') {
        setIsEditing(false);
      }
    };

    const inputCx = cn('text-input', 'text-input--number', 'editable__input', inputClassName);
    if (isEditing && editable) {
      return (
        <NumField
          inputRef={inputRef}
          value={held}
          onChange={handleChange}
          decimals={decimals}
          onBlur={() => setIsEditing(false)}
          onKeyDown={handleInputKeyDown}
          min={minValue}
          max={maxValue}
          size={size}
          inputClassName={inputCx}
          aria-label={ariaLabel}
        />
      );
    }

    const displayCx = cn('editable', displayClassName);
    return (
      <div
        ref={ref}
        className={displayCx}
        data-editable={editable || undefined}
        aria-label={editable ? `${displayValue ?? value} ${ariaLabel} (click to edit)` : ariaLabel}
        {...(editable && { onClick: handleClick, onKeyDown: handleKeyDown, role: 'button', tabIndex: 0 })}
        {...displayProps}
      >
        {displayValue ?? value}
        {editable && showEditIcon && <Icon name="edit" size="xs" className="editable__icon" aria-hidden={true} />}
      </div>
    );
  },
);

EditableValue.displayName = 'EditableValue';

export default EditableValue;
