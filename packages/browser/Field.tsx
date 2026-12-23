import { useContext, useEffect, useRef, type InputHTMLAttributes, type ReactNode, type Ref, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import {
  Button as AriaButton,
  FieldError,
  Input,
  Label,
  NumberField as AriaNumberField,
  NumberFieldStateContext,
  Text,
  TextArea,
  TextField as AriaTextField,
} from 'react-aria-components';
import { useLatest } from './useLatest';

type Common = {
  /** The visible label. Leave it out for a field that has an `aria-label`. */
  label?: string | undefined;
  /** Muted help under the control, read out with it. */
  hint?: ReactNode | undefined;
  /** Error text under the control. A field with an error is `data-invalid` and `aria-invalid`; `true` marks it with no text. */
  error?: ReactNode | undefined;
  /** A control beside the input, such as a roll button. */
  slot?: ReactNode | undefined;
  className?: string | undefined;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  name?: string | undefined;
  placeholder?: string | undefined;
};

// `wrap` keeps the control wrapper in place while a clear button comes and goes, or the input would remount and lose focus.
const parts = (
  { label, hint, error, slot, wrap }: Pick<Common, 'label' | 'hint' | 'error' | 'slot'> & { wrap?: boolean },
  control: ReactNode,
) => (
  <>
    {label && <Label className="field__label">{label}</Label>}
    {slot || wrap ? (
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
    {error && error !== true && <FieldError className="field__error">{error}</FieldError>}
  </>
);

type InputAttrs = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  keyof Common | 'value' | 'onChange' | 'children' | 'style' | 'maxLength' | 'size' | 'id' | 'aria-describedby' | 'aria-label' | 'ref'
>;

type Own = {
  /** Longest text the control takes. */
  max?: number | undefined;
  area?: boolean | undefined;
  rows?: number | undefined;
  id?: string | undefined;
  'aria-describedby'?: string | undefined;
  'aria-label'?: string | undefined;
  /** For a one-line input; a text area takes none. */
  inputRef?: Ref<HTMLInputElement> | undefined;
  /** A button, with this as its content, that clears the text; Escape clears it too. The input is `data-clearable` while the button shows. */
  clearable?: ReactNode | undefined;
};

type Text = { value: string; onChange: (v: string) => void; children?: undefined };
/** The label, hint and error around a control of your own, which React Aria's `Input` wires up. */
type Around = { children: ReactNode; value?: undefined; onChange?: undefined; clearable?: undefined };

/**
 * A labelled one-line input, or a text area with `area`. React Aria wires the label, hint and error to the control.
 * Other props (`placeholder`, `inputMode`, `onBlur`, `autoComplete`, ...) go to the input.
 * With `children` and no `value`, it is only the label, hint and error around a React Aria `Input` you bring.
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
  children,
  max,
  area,
  rows,
  inputRef,
  clearable,
  id,
  'aria-describedby': describedBy,
  'aria-label': ariaLabel,
  disabled,
  required,
  name,
  ...input
}: Common & InputAttrs & Own & (Text | Around)) {
  const own = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const clear = () => {
    onChange?.('');
    own.current?.focus();
  };
  const showClear = clearable !== undefined && !!value && !disabled;
  const props = {
    ...(input as object),
    ...(showClear && { 'data-clearable': true }),
    ...(showClear && {
      onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
        (input.onKeyDown as ((e: React.KeyboardEvent<HTMLInputElement>) => void) | undefined)?.(e);
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.preventDefault();
          clear();
        }
      },
    }),
    ref: (el: (HTMLInputElement & HTMLTextAreaElement) | null) => {
      own.current = el;
      if (typeof inputRef === 'function') inputRef(el);
      else if (inputRef) inputRef.current = el;
    },
  };
  const control =
    children !== undefined ? (
      children
    ) : area ? (
      <TextArea {...(rows !== undefined && { rows })} {...(props as object)} />
    ) : (
      <Input {...(props as object)} />
    );
  return (
    <AriaTextField
      className={className ? `field ${className}` : 'field'}
      {...(value !== undefined && { value })}
      {...(onChange !== undefined && { onChange })}
      {...(max !== undefined && { maxLength: max })}
      {...(id !== undefined && { id })}
      {...(describedBy !== undefined && { 'aria-describedby': describedBy })}
      {...(ariaLabel !== undefined && { 'aria-label': ariaLabel })}
      {...(name !== undefined && { name })}
      isInvalid={!!error}
      isDisabled={disabled ?? false}
      isRequired={required ?? false}
      validationBehavior="aria"
    >
      {parts(
        {
          label,
          hint,
          error,
          wrap: clearable !== undefined,
          slot: showClear ? (
            <>
              {slot}
              <AriaButton className="field__clear" aria-label="Clear input" onPress={clear}>
                {clearable}
              </AriaButton>
            </>
          ) : (
            slot
          ),
        },
        control,
      )}
    </AriaTextField>
  );
}

// React Aria reads a typed number on blur, and no blur comes when the page or the box goes away.
function KeepTyped({ typed }: { typed: RefObject<boolean> }) {
  const state = useLatest(useContext(NumberFieldStateContext)!);
  useEffect(() => {
    // Only after typing: a commit also clamps a stored value that the player did not touch.
    // Rendered at once, so a sheet that saves from an effect has the number queued before its own listener runs.
    const commitTyped = () => {
      if (typed.current) state.current.commit();
    };
    const keep = () => flushSync(commitTyped);
    const hide = () => {
      if (document.visibilityState === 'hidden') keep();
    };
    // Capture, to run before the listeners that flush a save, and before the router leaves the page on Back.
    const events = [
      ['pagehide', keep],
      ['popstate', keep],
      ['visibilitychange', hide],
    ] as const;
    for (const [event, run] of events) window.addEventListener(event, run, true);
    return () => {
      for (const [event, run] of events) window.removeEventListener(event, run, true);
      // A layout or a row can go while the page stays. A render is under way then, so no `flushSync`.
      commitTyped();
    };
  }, [state, typed]);
  return null;
}

/**
 * A box for a number, whole unless `decimals`. A value outside `min` and `max` is clamped when the box loses focus.
 * `onChange` runs then too, or on Enter. With no `label` it is `field--bare`, so an app can lay out the input alone.
 */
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
  decimals,
  asTyped,
  size,
  inputClassName,
  inputRef,
  onBlur,
  onKeyDown,
  id,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
  placeholder,
  disabled,
  required,
  name,
}: Common & {
  /** `undefined` shows an empty box. */
  value: number | undefined;
  onChange: (v: number) => void;
  min?: number;
  max?: number | undefined;
  decimals?: boolean;
  /** Also runs `onChange` on each keystroke that makes a whole number in range, or 0 for an emptied box, for a number that a button waits for. */
  asTyped?: boolean;
  size?: 'sm' | 'md' | 'lg' | undefined;
  inputClassName?: string | undefined;
  inputRef?: Ref<HTMLInputElement> | undefined;
  onBlur?: (() => void) | undefined;
  onKeyDown?: ((e: React.KeyboardEvent) => void) | undefined;
  id?: string | undefined;
  'aria-label'?: string | undefined;
  'aria-describedby'?: string | undefined;
}) => {
  const typed = useRef(false);
  const report = (text: string) => {
    typed.current = true;
    const n = Number(text); // 0 for an empty box
    if (asTyped && /^\d*$/.test(text) && n >= min && (max === undefined || n <= max)) onChange(n);
  };
  const handleRead = (v: number) => {
    // React Aria has read the text, so there is nothing left to keep when the box goes away.
    typed.current = false;
    if (Number.isFinite(v)) onChange(v);
  };
  return (
    <AriaNumberField
      className={['field', !label && 'field--bare', className].filter(Boolean).join(' ')}
      value={value ?? NaN}
      minValue={min}
      {...(max !== undefined && { maxValue: max })}
      // A step rounds on leaving the box; a format with no decimals would instead drop the "." as it is typed, and
      // read 1.5 as 15. The database rules refuse a fraction where a whole number belongs.
      {...(!decimals && { step: 1 })}
      // A separator put in while the player types would stop `report` from reading the next digits.
      {...(asTyped && { formatOptions: { useGrouping: false } })}
      onChange={handleRead}
      isInvalid={!!error}
      isDisabled={disabled ?? false}
      isRequired={required ?? false}
      validationBehavior="aria"
      {...(name !== undefined && { name })}
      {...(id !== undefined && { id })}
      {...(ariaLabel !== undefined && { 'aria-label': ariaLabel })}
      {...(describedBy !== undefined && { 'aria-describedby': describedBy })}
    >
      {parts(
        { label, hint, error, slot },
        <Input
          onChange={(e) => report(e.target.value)}
          {...(placeholder !== undefined && { placeholder })}
          {...(inputClassName !== undefined && { className: inputClassName })}
          {...(size !== undefined && { 'data-size': size })}
          {...(inputRef !== undefined && { ref: inputRef })}
          {...(onBlur !== undefined && { onBlur })}
          {...(onKeyDown !== undefined && { onKeyDown })}
        />,
      )}
      <KeepTyped typed={typed} />
    </AriaNumberField>
  );
};
