import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { signInWithEmail } from '@/services';
import SignInModal from './SignInModal';

vi.mock('@/services', async (actual) => ({ ...(await actual<object>()), signInWithEmail: vi.fn(), signInWithGoogle: vi.fn() }));

const show = () => render(<SignInModal isOpen onClose={vi.fn()} />);
const fill = () => {
  fireEvent.change(screen.getByLabelText(/^Email address/), { target: { value: 'a@example.com' } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'secret1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
};

describe('SignInModal', () => {
  it('lets a password manager fill the fields', () => {
    show();
    expect(screen.getByLabelText(/^Email address/)).toHaveAttribute('autocomplete', 'email');
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute('autocomplete', 'current-password');
  });

  it.each([
    ['auth/invalid-credential', 'Incorrect email or password.'],
    ['auth/popup-blocked', 'Your browser blocked the Google window. Allow popups for this site and try again.'],
  ])('explains %s', async (code, message) => {
    vi.mocked(signInWithEmail).mockRejectedValueOnce({ code });
    show();
    fill();
    expect(await screen.findByText(message)).toBeInTheDocument();
  });
});
