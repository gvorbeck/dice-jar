import { Button } from '@dice-jar/browser';
import { useCallback } from 'react';
import { Group } from 'react-aria-components';

import { Icon } from '@/ui';
import { Text } from '@/ui';
import type { ToastEntryProps } from '@dice-jar/browser';

/** Stonetop's look for a toast; the timing, dedupe and announcements are @dice-jar/browser's ToastProvider. */
export const ToastEntry = ({ item, onDismiss, onPause, onResume, onAction }: ToastEntryProps) => {
  const handleDismissItem = useCallback(() => onDismiss(item.id), [onDismiss, item.id]);
  const handleAction = useCallback(() => onAction(item.id), [onAction, item.id]);
  const handlePause = useCallback(() => onPause(item.id), [onPause, item.id]);
  const handleResume = useCallback(() => onResume(item.id), [onResume, item.id]);
  const iconName = ({ error: 'warning', success: 'check', info: 'info' } as const)[item.variant];
  // Errors interrupt assertively via role="alert" here. Info/success are announced
  // by the persistent polite live region in ToastProvider instead of a role/aria-live
  // on this node — a live region mounted together with its own text isn't reliably
  // announced, so this visual toast stays silent for screen readers by design.
  const isError = item.variant === 'error';

  return (
    <Group
      aria-label={`${item.variant} notification`}
      className="toast"
      data-variant={item.variant}
      data-exiting={item.exiting || undefined}
      onHoverStart={handlePause}
      onHoverEnd={handleResume}
      onFocus={handlePause}
      onBlur={handleResume}
    >
      <Icon name={iconName} size="small" className="toast__icon" data-variant={item.variant} />
      <Text as="span" size="xs" className="toast__body" role={isError ? 'alert' : undefined}>
        {item.message}
      </Text>
      {item.action && (
        <Button variant="ghost" size="sm" className="toast__action" onPress={handleAction}>
          {item.action.label}
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        icon={<Icon name="close" size="small" />}
        className="toast__dismiss"
        onPress={handleDismissItem}
        aria-label="Dismiss notification"
      />
    </Group>
  );
};
