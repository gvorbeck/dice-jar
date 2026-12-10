import type { ReactNode } from 'react';
import { MAX_LINE, MAX_PROSE, type Character } from '@/model/character';
import { Field } from '@dice-jar/browser';

export type Up = (fn: (draft: Character) => void) => void;

/** Name and description, as the creator's last step and the sheet both ask for them. */
export const DetailFields = ({ c, up }: { c: Character; up: Up }) => (
  <>
    <Field label="Name" max={MAX_LINE} value={c.name} onChange={(v) => up((d) => void (d.name = v))} />
    <Field label="Description" area max={MAX_PROSE} value={c.description} onChange={(v) => up((d) => void (d.description = v))} />
  </>
);

/** A native select, labelled for screen readers. */
export function Select({
  label,
  value,
  onChange,
  disabled,
  children,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      {children}
    </select>
  );
}
