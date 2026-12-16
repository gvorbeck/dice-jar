import { Group } from 'react-aria-components';
import { Button } from './Button';
import type { ToastEntryProps } from './toast';

/**
 * A plain toast for `ToastProvider`: the message and, if the toast has one, its action button. Hovering or focusing it holds it open.
 * A leaving toast's action is spent, so its button goes at once. Classes: `.toast` (with `data-exiting` while it leaves), `.toast__message` and `.toast__action`.
 */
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
    <span className="toast__message">{item.message}</span>
    {item.action && !item.exiting && (
      <Button className="toast__action" onPress={() => onAction(item.id)}>
        {item.action.label}
      </Button>
    )}
  </Group>
);
