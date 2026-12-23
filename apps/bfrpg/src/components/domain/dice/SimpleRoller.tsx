import { Button, NumField } from '@dice-jar/browser';
import React, { useState, useId, useEffect, useRef } from 'react';

import { rollNotation } from '@dice-jar/dice';
import './SimpleRoller.css';

interface SimpleRollerProps {
  /** The dice formula to roll (e.g., "3d6", "1d20+5") */
  formula: string;
  /** Label for the component, used for accessibility */
  label?: string;
  /** Initial value to display in the input */
  initialValue?: number;
  /** Minimum value for the number input */
  minValue?: number;
  /** Maximum value for the number input */
  maxValue?: number;
  /** Callback when the value changes (either from rolling or manual input) */
  onChange?: (value: number | undefined) => void;
  /** Additional props for the container div */
  containerProps?: React.HTMLAttributes<HTMLDivElement>;
}

const SimpleRoller: React.FC<SimpleRollerProps> = ({ formula, label, initialValue, minValue, maxValue, onChange, containerProps }) => {
  const [value, setValue] = useState<number | undefined>(initialValue);
  const [lastRollResult, setLastRollResult] = useState<string>('');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const componentId = useId();
  const inputId = `${componentId}-input`;
  const buttonId = `${componentId}-button`;
  const labelId = `${componentId}-label`;
  const resultId = `${componentId}-result`;

  // A pending announcement must not run after the page is gone
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Sync internal state with initialValue prop changes
  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  const handleRoll = () => {
    const parsed = rollNotation(formula);
    if (!parsed.ok) {
      setLastRollResult(`Failed to roll ${formula}: ${parsed.error}`);
      return;
    }
    const { total, breakdown } = parsed.outcome;
    setValue(total);
    onChange?.(total);

    // Create detailed result description for screen readers
    const rollDescription = `Rolled ${formula}: total result is ${total} (${breakdown})`;
    setLastRollResult(rollDescription);

    // Announce the result to screen readers
    timers.current.push(
      setTimeout(() => {
        const announcer = document.getElementById('dice-announcer');
        if (announcer) {
          announcer.textContent = rollDescription;
          // Clear after announcement
          timers.current.push(
            setTimeout(() => {
              announcer.textContent = '';
            }, 1000),
          );
        }
      }, 100),
    );
  };

  const handleInputChange = (newValue: number) => {
    setValue(newValue);
    onChange?.(newValue);
  };

  const effectiveLabel = label || `Roll ${formula}`;
  const buttonText = `Roll ${formula}`;

  return (
    <div role="group" aria-labelledby={labelId} {...containerProps}>
      {/* Screen reader accessible label */}
      <div id={labelId} className="sr-only">
        {effectiveLabel}
      </div>

      {/* Global dice announcer - only create once per page */}
      {!document.getElementById('dice-announcer') && <div id="dice-announcer" aria-live="polite" aria-atomic="true" className="sr-only" />}

      <div className="joined-row">
        <NumField
          id={inputId}
          // Empty until there is a roll: the box would show a value under its minimum as the minimum.
          value={value || undefined}
          placeholder="0"
          error={!value && !!minValue}
          onChange={handleInputChange}
          asTyped
          min={minValue ?? 0}
          max={maxValue}
          aria-label={`Result of ${formula} roll${
            minValue !== undefined && maxValue !== undefined ? ` (range ${minValue}-${maxValue})` : ''
          }`}
          aria-describedby={`${buttonId} ${resultId}`}
          inputClassName="text-input text-input--number joined-input roller-input"
          size="md"
        />
        <Button
          variant="primary"
          size="md"
          id={buttonId}
          onPress={handleRoll}
          aria-label={`Roll ${formula} dice${
            minValue !== undefined && maxValue !== undefined ? `. Expected range: ${minValue} to ${maxValue}` : ''
          }`}
          aria-describedby={inputId}
          className="joined-button"
        >
          {buttonText}
        </Button>
      </div>

      {/* Hidden result description for screen readers */}
      {lastRollResult && (
        <div id={resultId} className="sr-only">
          {lastRollResult}
        </div>
      )}
    </div>
  );
};

export default SimpleRoller;
