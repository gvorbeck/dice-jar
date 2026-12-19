import { useRef, type ChangeEvent } from 'react';

/** A hidden JSON file input: render `input` anywhere, call `open()` to show the picker, and `onFile` gets the chosen file (the input resets, so the same file can be picked again). */
export function useJsonPicker(onFile: (f: File) => void, label?: string) {
  const ref = useRef<HTMLInputElement>(null);
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) onFile(f);
  };
  const input = <input ref={ref} type="file" accept=".json,application/json" hidden aria-label={label} onChange={handleChange} />;
  return { open: () => ref.current?.click(), input };
}
