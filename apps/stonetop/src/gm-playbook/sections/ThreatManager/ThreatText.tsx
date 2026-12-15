import { useCallback } from 'react';
import { Field, useDebouncedTextField } from '@dice-jar/browser';

export type ThreatTextField = 'name' | 'instinct' | 'description' | 'impendingDoom' | 'stakes';

interface ThreatTextProps {
  field: ThreatTextField;
  label: string;
  value: string;
  max: number;
  onField: (field: ThreatTextField, value: string) => Promise<void>;
  area?: boolean;
  hint?: string;
}

// One free-text field of a threat: typing shows at once, and the save waits for a pause or for blur.
export const ThreatText = ({ field, label, value, max, onField, area, hint }: ThreatTextProps) => {
  const save = useCallback((next: string) => onField(field, next), [onField, field]);
  const text = useDebouncedTextField(value, save);
  return (
    <Field
      label={label}
      value={text.value}
      onChange={text.onChange}
      onBlur={text.onBlur}
      max={max}
      area={area}
      rows={area ? 3 : undefined}
      hint={hint}
    />
  );
};
