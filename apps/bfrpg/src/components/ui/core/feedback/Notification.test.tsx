import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Notification } from './Notification';

const show = (exiting: boolean) =>
  render(
    <Notification
      item={{ id: 't1', message: 'Removed', variant: 'info', exiting, action: { label: 'Undo', onPress: () => {} } }}
      onDismiss={vi.fn()}
      onPause={vi.fn()}
      onResume={vi.fn()}
      onAction={vi.fn()}
    />,
  );

describe('Notification', () => {
  it('takes a leaving notification and its spent action out of reach, so only the live Undo can be pressed', () => {
    show(true);
    expect(screen.getByText('Removed').closest('.notification')?.hasAttribute('inert')).toBe(true);
  });

  it('keeps a shown notification and its action in reach', () => {
    show(false);
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
  });
});
