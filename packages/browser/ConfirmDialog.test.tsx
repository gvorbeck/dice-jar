// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from './ConfirmDialog';

afterEach(cleanup);

const ask = (props: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) => {
  const onClose = vi.fn();
  const onConfirm = vi.fn();
  render(
    <ConfirmDialog title="Delete it?" confirm="Delete" onClose={onClose} onConfirm={onConfirm} {...props}>
      This cannot be undone.
    </ConfirmDialog>,
  );
  return { onClose, onConfirm };
};

describe('ConfirmDialog', () => {
  it('is an alertdialog named by its title, with the text and the BEM classes', () => {
    ask();
    const dialog = screen.getByRole('alertdialog', { name: 'Delete it?' });
    expect(dialog.querySelector('.confirm__title')?.textContent).toBe('Delete it?');
    expect(dialog.querySelector('.confirm__text')?.textContent).toBe('This cannot be undone.');
    expect(dialog.querySelector('.confirm__actions')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete' }).classList.contains('confirm__yes')).toBe(true);
    expect(screen.getByRole('button', { name: 'Cancel' }).classList.contains('confirm__no')).toBe(true);
  });

  it('closes, then confirms, when the confirm button is pressed', async () => {
    const calls: string[] = [];
    ask({ onClose: () => calls.push('close'), onConfirm: () => calls.push('confirm') });
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(calls).toEqual(['close', 'confirm']);
  });

  it('only closes on Cancel and on Escape', async () => {
    const { onClose, onConfirm } = ask();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledOnce();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows nothing when open is false', () => {
    ask({ open: false });
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
