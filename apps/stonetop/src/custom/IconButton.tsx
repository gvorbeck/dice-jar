import type { ComponentProps } from 'react';
import { Button, Tooltip } from '@dice-jar/browser';
import { Icon } from './Icon';

type Props = {
  icon: 'dice' | 'tombstone' | 'download' | 'upload' | 'copy' | 'check';
  label: string;
  side?: 'top' | 'right';
  className?: string;
  onPress: () => void;
} & Pick<ComponentProps<typeof Button>, 'disabled'>;
/** A small button with a drawing. A tooltip has its name. */
export const IconButton = ({ icon, label, side = 'top', className = 'btn--sm', disabled = false, onPress }: Props) => (
  <Tooltip content={label} side={side}>
    <Button className={className} icon={<Icon name={icon} size="small" />} aria-label={label} disabled={disabled} onPress={onPress} />
  </Tooltip>
);
