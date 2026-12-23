import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toastModuleMock } from '@/test/toastMock';
import { SteadingAssets } from '../SteadingAssets';

vi.mock('@dice-jar/browser/toast', () => toastModuleMock());

describe('a money field left at once', () => {
  it('still saves what was typed', async () => {
    const onSave = vi.fn(async () => {});
    const user = userEvent.setup();
    const { unmount } = render(<SteadingAssets steading={{}} onSave={onSave} />);
    await user.type(screen.getAllByRole('spinbutton')[0]!, '7');
    unmount();
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledWith({ silverPurses: 7 }));
  });

  it('does not save a value that was typed and then erased', async () => {
    const onSave = vi.fn(async () => {});
    const user = userEvent.setup();
    const { unmount } = render(<SteadingAssets steading={{ silverPurses: 2 }} onSave={onSave} />);
    const field = screen.getAllByRole('spinbutton')[0]!;
    await user.clear(field);
    await user.type(field, '5');
    await user.clear(field);
    unmount();
    await new Promise((done) => setTimeout(done, 20));
    expect(onSave).not.toHaveBeenCalledWith({ silverPurses: 5 });
  });
});
