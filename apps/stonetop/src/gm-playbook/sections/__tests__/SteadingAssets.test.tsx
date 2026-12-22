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
});
