import { forwardRef, type ReactNode, type ElementType, type ComponentPropsWithoutRef, type Ref } from 'react';
import { cn } from '@dice-jar/cn';
import { Icon, type IconName, type IconSize } from '../Icon/Icon';

type ButtonOwnProps<E extends ElementType> = {
  as?: E;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  fullWidth?: boolean;
  icon?: IconName;
  children?: ReactNode;
  className?: string;
};

type ButtonWithIconOnly<E extends ElementType> = ButtonOwnProps<E> &
  Omit<ComponentPropsWithoutRef<E>, keyof ButtonOwnProps<E>> & { icon: IconName; children?: never; 'aria-label': string };
type ButtonWithChildren<E extends ElementType> = ButtonOwnProps<E> &
  Omit<ComponentPropsWithoutRef<E>, keyof ButtonOwnProps<E>> & { icon?: IconName; children: ReactNode };

export type ButtonProps<E extends ElementType = 'button'> = ButtonWithIconOnly<E> | ButtonWithChildren<E>;

const iconSizeMap: Record<'sm' | 'md' | 'lg' | 'xl', IconSize> = {
  sm: 'small',
  md: 'small',
  lg: 'medium',
  xl: 'large',
};

const ButtonInner = (
  { as, variant = 'primary', size = 'md', icon, fullWidth = false, className, children, ...props }: ButtonProps,
  ref: Ref<Element>,
) => {
  const Tag = (as ?? 'button') as ElementType;
  const cx = cn('button field-focus-visible', className);

  return (
    <Tag
      ref={ref}
      className={cx}
      data-variant={variant}
      data-size={size}
      data-icon-only={(icon && !children) || undefined}
      data-full-width={fullWidth || undefined}
      {...(props as ComponentPropsWithoutRef<typeof Tag>)}
    >
      {icon && <Icon name={icon} size={iconSizeMap[size]} />}
      {children}
    </Tag>
  );
};

export const Button = forwardRef(ButtonInner) as <E extends ElementType = 'button'>(
  props: ButtonProps<E> & { ref?: Ref<Element> },
) => ReactNode;
