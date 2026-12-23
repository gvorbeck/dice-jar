import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from './App';

vi.mock('@/components/app/Routes', () => ({ Routes: () => <p>the page</p> }));
// The sign-in window that did not download, as without a connection.
vi.mock('./components/modals/auth/SignInModal', () => ({
  default: () => {
    throw new Error('Failed to fetch dynamically imported module');
  },
}));

describe('a sign-in window that does not load', () => {
  it('says so and keeps the page', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', () => new Promise(() => {})); // the alerts file, which no test reads
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getAllByRole('button', { name: 'Sign In' })[0]!);
    expect(await screen.findByRole('group', { name: 'error notification' })).toHaveTextContent(/sign in did not load/i);
    expect(screen.getByText('the page')).toBeInTheDocument();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
});
