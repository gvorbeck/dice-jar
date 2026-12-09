import { Button } from '@dice-jar/browser';
import { Group } from 'react-aria-components';
import type { ToastEntryProps } from '@dice-jar/browser';

/** Corpseroll's look for a toast; the timing and announcements are @dice-jar/browser's ToastProvider. Hover or focus holds it open. */
export const ToastEntry = ({ item, onPause, onResume, onAction }: ToastEntryProps) => (
  <Group
    aria-label="Notification"
    className="toast"
    data-exiting={item.exiting || undefined}
    onHoverStart={() => onPause(item.id)}
    onHoverEnd={() => onResume(item.id)}
    onFocus={() => onPause(item.id)}
    onBlur={() => onResume(item.id)}
  >
    <span>{item.message}</span>
    {item.action && (
      <Button variant="ghost" size="sm" onPress={() => onAction(item.id)}>
        {item.action.label}
      </Button>
    )}
  </Group>
);
