import { useState, useCallback } from 'react';
import { useLatest } from '@dice-jar/browser';
import type { PlaybookFeatures } from '@/model';

// The saves of useCrewSave report their own failures.
export const useTrackedField = (
  initialValue: string,
  fieldKey: keyof PlaybookFeatures,
  saveDebounced: (patch: Partial<PlaybookFeatures>) => void,
  flushDebounce: (patch: Partial<PlaybookFeatures>) => Promise<void>,
) => {
  const [value, setValue] = useState(initialValue);
  const valueRef = useLatest(value);
  // `change` takes the text, for a shared `Field`; `handleChange` takes the event, for a plain input.
  const change = useCallback(
    (val: string) => {
      setValue(val);
      saveDebounced({ [fieldKey]: val });
    },
    [fieldKey, saveDebounced],
  );
  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => change(e.target.value), [change]);
  const handleBlur = useCallback(() => {
    void flushDebounce({ [fieldKey]: valueRef.current });
  }, [fieldKey, flushDebounce, valueRef]);
  return { value, setValue, change, handleChange, handleBlur };
};
