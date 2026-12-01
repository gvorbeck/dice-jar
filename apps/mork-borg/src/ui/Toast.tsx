import { Group } from 'react-aria-components';
import type { ToastEntryProps } from '@dice-jar/browser';
import { cn } from '@dice-jar/cn';
import { Btn } from '@/ui';

/** Corpseroll's look for a toast; the timing and announcements are @dice-jar/browser's ToastProvider. Hover or focus holds it open. */
export const ToastEntry = ({ item, onPause, onResume, onAction }: ToastEntryProps) => (
  <Group
    aria-label="Notification"
    className={cn('cr-toast', item.exiting && 'cr-toast--exiting')}
    onHoverStart={() => onPause(item.id)}
    onHoverEnd={() => onResume(item.id)}
    onFocus={() => onPause(item.id)}
    onBlur={() => onResume(item.id)}
  >
    <span>{item.message}</span>
    {item.action && (
      <Btn small onPress={() => onAction(item.id)}>
        {item.action.label}
      </Btn>
    )}
  </Group>
);
