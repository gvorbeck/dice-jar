import type { AriaRole, ReactNode, Ref } from 'react';
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components';

// Optional props may be passed as `undefined`, as a conditional value gives.
type Loose<T> = { [K in keyof T]?: T[K] | undefined };

type OwnProps = {
  children?: ReactNode;
  className?: string;
  /** Look, as `data-variant`; the app's CSS names the values. */
  variant?: string;
  /** Size, as `data-size`; the app's CSS names the values. */
  size?: string;
  /** `data-full-width`, for a button as wide as its container. */
  fullWidth?: boolean;
  /** Drawn before the children; a button with an icon and no children is `data-icon-only`. */
  icon?: ReactNode;
  disabled?: boolean;
  /** A spinner shows over the hidden label, the button is inert and `loadingText` is read out. */
  loading?: boolean;
  loadingText?: string;
  title?: string;
  role?: AriaRole;
  tabIndex?: number;
  ref?: Ref<HTMLButtonElement>;
};

export type ButtonProps = Loose<Omit<AriaButtonProps, 'className' | 'style' | 'children' | 'isDisabled' | 'isPending' | 'render'>> &
  Loose<OwnProps>;

/** The app's button: a React Aria button with the class `btn`. Each app styles `.btn` and its `data-variant` and `data-size` values. */
export const Button = ({
  children,
  className,
  variant,
  size,
  fullWidth,
  icon,
  disabled,
  loading,
  loadingText = 'Loading...',
  title,
  role,
  tabIndex,
  ...rest
}: ButtonProps) => (
  <AriaButton
    className={className ? `btn ${className}` : 'btn'}
    data-variant={variant}
    data-size={size}
    data-full-width={fullWidth || undefined}
    data-icon-only={(icon && !children) || undefined}
    isDisabled={disabled ?? false}
    isPending={loading ?? false}
    // React Aria drops `title`, `role` and `tabIndex` from the DOM props, so draw them back on.
    render={(domProps) => <button {...domProps} title={title} role={role} {...(tabIndex !== undefined && { tabIndex })} />}
    {...(rest as AriaButtonProps)}
  >
    {loading && <span aria-hidden="true" className="btn__spinner" />}
    <span className="btn__label" data-loading={loading || undefined}>
      {icon}
      {children}
    </span>
    {loading && <span className="sr-only">{loadingText}</span>}
  </AriaButton>
);
