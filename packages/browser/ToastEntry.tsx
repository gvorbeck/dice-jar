import { Group } from 'react-aria-components';
import { Button } from './Button';
import type { ToastEntryProps } from './toast';

/**
 * A plain toast for `ToastProvider`: the message and, if the toast has one, its action button. Hovering or focusing it holds it open.
 * Classes: `.toast` (with `data-exiting` and `inert` while it leaves), `.toast__message` and `.toast__action`.
 */
export const ToastEntry = ({ item, onPause, onResume, onAction }: ToastEntryProps) => (
  <Group
    aria-label="Notification"
    className="toast"
    data-exiting={item.exiting || undefined}
    // A leaving toast's action is spent; inert keeps its button from being pressed or read while it fades.
    inert={item.exiting}
    onHoverStart={() => onPause(item.id)}
    onHoverEnd={() => onResume(item.id)}
    onFocus={() => onPause(item.id)}
    onBlur={() => onResume(item.id)}
  >
    <span className="toast__message">{item.message}</span>
    {item.action && (
      <Button className="toast__action" onPress={() => onAction(item.id)}>
        {item.action.label}
      </Button>
    )}
  </Group>
);
