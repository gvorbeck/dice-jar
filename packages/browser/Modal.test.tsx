// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal } from './Modal';

afterEach(cleanup);

const Dialog = ({ onClose = vi.fn(), ...props }: Partial<Parameters<typeof Modal>[0]>) => (
  <Modal open onClose={onClose} aria-labelledby="title" {...props}>
    <h2 id="title">Settings</h2>
    <button>First</button>
    <button>Last</button>
  </Modal>
);

describe('Modal', () => {
  it('renders nothing when closed', () => {
    render(<Dialog open={false} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows its contents in a dialog named by aria-labelledby', () => {
    render(<Dialog />);
    expect(screen.getByRole('dialog').getAttribute('aria-labelledby')).toBe('title');
    expect(screen.getByText('Settings')).toBeTruthy();
  });

  it('is an alertdialog when asked', () => {
    render(<Dialog role="alertdialog" />);
    expect(screen.getByRole('alertdialog')).toBeTruthy();
  });

  it('puts the BEM classes, the size and the caller className on its elements', () => {
    render(<Dialog size="lg" className="mine" />);
    const dialog = screen.getByRole('dialog');
    const panel = dialog.parentElement!;
    expect(dialog.className).toBe('modal__dialog');
    expect(panel.className).toBe('modal__panel mine');
    expect(panel.getAttribute('data-size')).toBe('lg');
    expect(panel.parentElement!.className).toBe('modal');
  });

  it('hides the rest of the app from assistive tech while open', () => {
    render(
      <>
        <button>Outside</button>
        <Dialog />
      </>,
    );
    expect(screen.queryByRole('button', { name: 'Outside' })).toBeNull();
  });

  it('moves focus into the dialog when it opens', () => {
    render(<Dialog />);
    expect(document.activeElement).toBe(screen.getByRole('dialog'));
  });

  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(<Dialog onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the backdrop is clicked, not when the content is', async () => {
    const onClose = vi.fn();
    render(<Dialog onClose={onClose} />);
    await userEvent.click(screen.getByText('Settings'));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('dialog').parentElement!.parentElement!); // dialog > panel > backdrop
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps Tab focus inside, wrapping both ways', async () => {
    render(<Dialog />);
    const first = screen.getByRole('button', { name: 'First' });
    const last = screen.getByRole('button', { name: 'Last' });
    last.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(first);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(last);
  });

  it('gives focus back to what had it when it closes', async () => {
    const Harness = ({ open }: { open: boolean }) => (
      <>
        <button>Open</button>
        <Dialog open={open} />
      </>
    );
    const { rerender } = render(<Harness open={false} />);
    const trigger = screen.getByRole('button', { name: 'Open' });
    trigger.focus();
    rerender(<Harness open />);
    rerender(<Harness open={false} />);
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });
});
