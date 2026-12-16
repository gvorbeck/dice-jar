// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastEntry } from './ToastEntry';
import { ToastProvider, useToast, type ToastItem } from './toast';

afterEach(cleanup);

const show = (item: Partial<ToastItem> = {}) => {
  const props = { onDismiss: vi.fn(), onPause: vi.fn(), onResume: vi.fn(), onAction: vi.fn() };
  render(<ToastEntry item={{ id: 't1', message: 'Saved', variant: 'info', exiting: false, ...item }} {...props} />);
  return props;
};

describe('ToastEntry', () => {
  it('shows the message with the BEM classes and no button without an action', () => {
    show();
    const toast = screen.getByRole('group', { name: 'Notification' });
    expect(toast.classList.contains('toast')).toBe(true);
    expect(toast.querySelector('.toast__message')?.textContent).toBe('Saved');
    expect(screen.queryByRole('button')).toBeNull();
    expect(toast.hasAttribute('data-exiting')).toBe(false);
  });

  it('sets data-exiting while the toast leaves', () => {
    show({ exiting: true });
    expect(screen.getByText('Saved').closest('.toast')?.hasAttribute('data-exiting')).toBe(true);
  });

  it('takes a leaving toast and its spent action out of reach, so only the live Undo can be pressed', () => {
    show({ exiting: true, action: { label: 'Undo', onPress: () => {} } });
    expect(screen.getByText('Saved').closest('.toast')?.hasAttribute('inert')).toBe(true);
  });

  it('draws the action as a button that calls onAction with the id', async () => {
    const { onAction } = show({ action: { label: 'Undo', onPress: () => {} } });
    const button = screen.getByRole('button', { name: 'Undo' });
    expect(button.classList.contains('toast__action')).toBe(true);
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledWith('t1');
  });

  it('pauses on hover and focus, and resumes on leave and blur', async () => {
    const { onPause, onResume } = show({ action: { label: 'Undo', onPress: () => {} } });
    const toast = screen.getByRole('group');
    await userEvent.hover(toast);
    expect(onPause).toHaveBeenCalledWith('t1');
    await userEvent.unhover(toast);
    expect(onResume).toHaveBeenCalledWith('t1');
    onPause.mockClear();
    onResume.mockClear();
    fireEvent.focus(screen.getByRole('button'));
    expect(onPause).toHaveBeenCalledWith('t1');
    fireEvent.blur(screen.getByRole('button'));
    expect(onResume).toHaveBeenCalledWith('t1');
  });

  it('runs the action once and closes the toast inside ToastProvider', async () => {
    const onPress = vi.fn();
    const Trigger = () => {
      const { addToast } = useToast();
      return <button onClick={() => addToast('Removed', 'info', false, { label: 'Undo', onPress })}>show</button>;
    };
    render(
      <ToastProvider Entry={ToastEntry}>
        <Trigger />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'show' }));
    const undo = await screen.findByRole('button', { name: 'Undo' });
    await userEvent.click(undo);
    expect(onPress).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull());
  });
});
