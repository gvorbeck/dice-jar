import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import {
  FieldError,
  Input,
  Label,
  NumberField as AriaNumberField,
  Text,
  TextArea,
  TextField as AriaTextField,
} from 'react-aria-components';

type Common = {
  label: string;
  /** Muted help under the control, read out with it. */
  hint?: ReactNode | undefined;
  /** Error text under the control. A field with an error is `data-invalid` and `aria-invalid`. */
  error?: ReactNode | undefined;
  /** A control beside the input, such as a roll button. */
  slot?: ReactNode | undefined;
  className?: string | undefined;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  name?: string | undefined;
  placeholder?: string | undefined;
};

const parts = ({ label, hint, error, slot }: Pick<Common, 'label' | 'hint' | 'error' | 'slot'>, control: ReactNode) => (
  <>
    <Label className="field__label">{label}</Label>
    {slot ? (
      <div className="field__control">
        {control}
        {slot}
      </div>
    ) : (
      control
    )}
    {hint && (
      <Text slot="description" className="field__hint">
        {hint}
      </Text>
    )}
    {error && <FieldError className="field__error">{error}</FieldError>}
  </>
);

type InputAttrs = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  keyof Common | 'value' | 'onChange' | 'children' | 'style' | 'maxLength' | 'size' | 'id' | 'aria-describedby' | 'ref'
>;

/**
 * A labelled one-line input, or a text area with `area`. React Aria wires the label, hint and error to the control.
 * Other props (`placeholder`, `inputMode`, `onBlur`, `autoComplete`, ...) go to the input.
 */
// `input` is cast where it is spread: callers may pass `undefined` for an optional prop, which React Aria's input types refuse under exactOptionalPropertyTypes.
export function Field({
  label,
  hint,
  error,
  slot,
  className,
  value,
  onChange,
  max,
  area,
  rows,
  inputRef,
  id,
  'aria-describedby': describedBy,
  disabled,
  required,
  name,
  ...input
}: Common &
  InputAttrs & {
    value: string;
    onChange: (v: string) => void;
    /** Longest text the control takes. */
    max?: number | undefined;
    area?: boolean | undefined;
    rows?: number | undefined;
    id?: string | undefined;
    'aria-describedby'?: string | undefined;
    /** For a one-line input; a text area takes none. */
    inputRef?: Ref<HTMLInputElement> | undefined;
  }) {
  return (
    <AriaTextField
      className={className ? `field ${className}` : 'field'}
      value={value}
      onChange={onChange}
      {...(max !== undefined && { maxLength: max })}
      {...(id !== undefined && { id })}
      {...(describedBy !== undefined && { 'aria-describedby': describedBy })}
      {...(name !== undefined && { name })}
      isInvalid={!!error}
      isDisabled={disabled ?? false}
      isRequired={required ?? false}
    >
      {parts(
        { label, hint, error, slot },
        area ? (
          <TextArea {...(rows !== undefined && { rows })} {...(input as object)} />
        ) : (
          <Input {...(inputRef !== undefined && { ref: inputRef })} {...(input as object)} />
        ),
      )}
    </AriaTextField>
  );
}

/** A labelled number box. A value outside `min` and `max` is clamped when the box loses focus. */
export const NumField = ({
  label,
  hint,
  error,
  slot,
  className,
  value,
  onChange,
  min = 0,
  max,
  placeholder,
  disabled,
  required,
  name,
}: Common & { value: number; onChange: (v: number) => void; min?: number; max: number }) => (
  <AriaNumberField
    className={className ? `field ${className}` : 'field'}
    value={value}
    minValue={min}
    maxValue={max}
    onChange={(v) => Number.isFinite(v) && onChange(v)}
    isInvalid={!!error}
    isDisabled={disabled ?? false}
    isRequired={required ?? false}
    {...(name !== undefined && { name })}
  >
    {parts({ label, hint, error, slot }, <Input {...(placeholder !== undefined && { placeholder })} />)}
  </AriaNumberField>
);
