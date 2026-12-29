import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@dice-jar/browser';

type InputProps = { multiline?: false } & InputHTMLAttributes<HTMLInputElement>;
type TextareaProps = { multiline: true } & TextareaHTMLAttributes<HTMLTextAreaElement>;

/** An input with no label of its own, for one that has an `aria-label` or sits in a layout that labels it. A labelled field is a `Field` from `@dice-jar/browser`. */
export const Input = forwardRef<HTMLInputElement | HTMLTextAreaElement, InputProps | TextareaProps>(
  ({ className, multiline, ...props }, ref) => {
    const cx = cn('input field-focus-visible', className);
    return multiline ? (
      <textarea ref={ref as React.Ref<HTMLTextAreaElement>} className={cx} {...(props as TextareaHTMLAttributes<HTMLTextAreaElement>)} />
    ) : (
      <input ref={ref as React.Ref<HTMLInputElement>} className={cx} {...(props as InputHTMLAttributes<HTMLInputElement>)} />
    );
  },
);
