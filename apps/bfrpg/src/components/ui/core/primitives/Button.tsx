import { forwardRef, type ReactNode } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { cn } from '@dice-jar/cn';
import type { BaseButtonProps } from '@/types';
import { Icon, type IconName } from '@/components/ui/core/display/Icon';
import './Button.css';

export interface ButtonProps extends Omit<BaseButtonProps, 'onClick'> {
  // Fired through RAC's onPress, which also stops the press reaching parents; the click event is not exposed
  onClick?: () => void;
  children?: ReactNode;
  icon?: IconName;
  iconSize?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      icon,
      iconSize = 'sm',
      loading = false,
      loadingText = 'Loading...',
      disabled,
      type = 'button',
      variant = 'primary',
      size = 'md',
      className = '',
      'aria-label': ariaLabel,
      onClick,
      title,
      ...props
    },
    ref,
  ) => {
    return (
      <AriaButton
        ref={ref}
        type={type}
        isDisabled={disabled ?? false}
        isPending={loading}
        {...(ariaLabel && { 'aria-label': ariaLabel })}
        {...(onClick && { onPress: onClick })}
        className={cn('btn', className)}
        data-variant={variant}
        data-size={size}
        // RAC filters title out of the DOM props, so render it back on
        render={(domProps) => <button {...domProps} title={title} />}
        {...(props as object)}
      >
        {loading && <span aria-hidden="true" className="btn__spinner" />}
        <span className="btn__label" data-loading={loading || undefined}>
          {icon && <Icon name={icon} size={iconSize} />}
          {children}
        </span>
        {loading && <span className="sr-only">{loadingText}</span>}
      </AriaButton>
    );
  },
);

Button.displayName = 'Button';

export default Button;
