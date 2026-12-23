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

  it('has no text field when `typed` is not set', () => {
    ask();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect((screen.getByRole('button', { name: 'Delete' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('keeps the confirm button off until the typed word matches, ignoring case and spaces', async () => {
    const { onConfirm } = ask({ typed: 'DELETE' });
    const confirm = screen.getByRole('button', { name: 'Delete' }) as HTMLButtonElement;
    const field = screen.getByRole('textbox', { name: 'Type DELETE to confirm' });
    expect(confirm.disabled).toBe(true);
    await userEvent.type(field, 'delet');
    expect(confirm.disabled).toBe(true);
    await userEvent.type(field, 'e ');
    expect(confirm.disabled).toBe(false);
    const calls: string[] = [];
    onConfirm.mockImplementation(() => calls.push('confirm'));
    await userEvent.click(confirm);
    expect(calls).toEqual(['confirm']);
  });

  it('clears the typed word when the dialog closes and opens again', async () => {
    const onClose = vi.fn();
    const props = { title: 'Delete it?', confirm: 'Delete', typed: 'DELETE', onClose, onConfirm: vi.fn() };
    const { rerender } = render(<ConfirmDialog {...props}>Sure?</ConfirmDialog>);
    await userEvent.type(screen.getByRole('textbox'), 'DELETE');
    rerender(
      <ConfirmDialog {...props} open={false}>
        Sure?
      </ConfirmDialog>,
    );
    rerender(
      <ConfirmDialog {...props} open>
        Sure?
      </ConfirmDialog>,
    );
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('');
  });

  it('with keepOpen, confirming runs the action and leaves closing to the caller', async () => {
    const { onClose, onConfirm } = ask({ keepOpen: true });
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('turns both buttons off while pending', () => {
    ask({ pending: true });
    expect((screen.getByRole('button', { name: 'Delete' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('ignores Escape while pending, so the dialog stays until the action ends', async () => {
    const { onClose } = ask({ pending: true });
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows nothing when open is false', () => {
    ask({ open: false });
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
