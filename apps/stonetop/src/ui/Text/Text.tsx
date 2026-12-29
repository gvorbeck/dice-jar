import { type ComponentPropsWithoutRef } from 'react';
import { cn } from '@dice-jar/browser';
import { parseInlineMarkdown } from '@/lib/parseMarkdown';

interface TextProps extends ComponentPropsWithoutRef<'span'> {
  as?: 'p' | 'span' | 'li';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  color?: 'default' | 'muted' | 'tertiary' | 'accent';
  font?: 'sans' | 'serif';
  weight?: 'normal' | 'semibold' | 'bold';
  leading?: 'tight' | 'normal' | 'loose';
  italic?: boolean;
}

export const Text = ({
  as: Tag = 'p',
  size = 'sm',
  color = 'default',
  font = 'sans',
  weight = 'normal',
  italic = false,
  leading,
  className,
  children,
  ...props
}: TextProps) => {
  const cx = cn('text', className);

  const content = typeof children === 'string' ? parseInlineMarkdown(children) : children;
  return (
    <Tag
      className={cx}
      data-size={size}
      data-color={color}
      data-font={font}
      data-weight={weight === 'normal' ? undefined : weight}
      data-italic={italic || undefined}
      data-leading={leading}
      {...props}
    >
      {content}
    </Tag>
  );
};
