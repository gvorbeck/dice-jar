import { useId } from 'react';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SelectGroup<T extends string = string> {
  label: string;
  options: SelectOption<T>[];
}

type Props<T extends string> = {
  label: string;
  /** Show the label above or beside the select. Otherwise it is only the accessible name. */
  visible?: boolean;
  /** `''` when nothing is chosen yet; with `placeholder` that option shows. */
  value: T | '';
  onChange: (value: T) => void;
  /** A first option that cannot be chosen, shown while `value` is `''`. */
  placeholder?: string;
  /** Help under the select, read with it. */
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  /** Added to the `<select>`. */
  className?: string;
  'aria-describedby'?: string | undefined;
} & ({ options: SelectOption<T>[]; groups?: never } | { groups: SelectGroup<T>[]; options?: never });

const renderOption = <T extends string>(o: SelectOption<T>) => (
  <option key={o.value} value={o.value} disabled={o.disabled}>
    {o.label}
  </option>
);

/**
 * A native select. Classes: `.select` (the root), `.select__label` with `.select__required` (the star, drawn only when `required`),
 * `.select__control` (the box around the select, for a chevron drawn with `::after`), `.select__input` (the `<select>`, with the class
 * you pass added; it has `data-placeholder` while nothing is chosen) and `.select__hint`.
 */
export const Select = <T extends string>({
  label,
  visible,
  value,
  onChange,
  placeholder,
  hint,
  required,
  disabled,
  id,
  className,
  'aria-describedby': describedBy,
  options,
  groups,
}: Props<T>) => {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const hintId = hint ? `${selectId}-hint` : undefined;
  const described = [describedBy, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="select">
      {visible && (
        <label className="select__label" htmlFor={selectId}>
          {label}
          {required && (
            <span className="select__required" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="select__control">
        <select
          id={selectId}
          className={className ? `select__input ${className}` : 'select__input'}
          aria-label={visible ? undefined : label}
          aria-describedby={described}
          data-placeholder={value === '' || undefined}
          value={value}
          required={required}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value as T)}
        >
          {placeholder !== undefined && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {groups
            ? groups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map(renderOption)}
                </optgroup>
              ))
            : options.map(renderOption)}
        </select>
      </div>
      {hint && (
        <div id={hintId} className="select__hint">
          {hint}
        </div>
      )}
    </div>
  );
};
