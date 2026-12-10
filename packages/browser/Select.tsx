import type { ReactNode } from 'react';

/**
 * A native select with a label. By default the label is for screen readers only (`aria-label`); `visible` also shows it, in a
 * label that wraps the select, so a click on the text focuses it. Classes: `.select__control` (the `<select>`, with the class you pass
 * added) and, with `visible`, `.select` (the wrapping label) and `.select__label`.
 */
export const Select = ({
  label,
  value,
  onChange,
  visible,
  disabled,
  className,
  children,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  visible?: boolean;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) => {
  const select = (
    <select
      className={className ? `select__control ${className}` : 'select__control'}
      aria-label={visible ? undefined : label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      {children}
    </select>
  );
  return visible ? (
    <label className="select">
      <span className="select__label">{label}</span>
      {select}
    </label>
  ) : (
    select
  );
};
