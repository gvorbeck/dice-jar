import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@dice-jar/browser';
import { Routes } from '@/components/app/Routes';
import { Notification } from '@/components/ui/core/feedback';
import { ErrorPage } from '@/components/ui/core/feedback/ErrorPage';

vi.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: { uid: 'u1' }, loading: false }) }));
vi.mock('@/hooks/queries/useEnhancedQueries', () => ({
  useEnhancedCharacters: () => ({ data: [{ id: 'c1' }], isLoading: false }),
  useEnhancedCharacterSheet: () => ({ character: null, loading: false, error: null }),
  useEnhancedGame: () => ({ game: null, loading: false, error: null }),
}));
vi.mock('@/components/features/character/management', () => ({ CharactersList: () => null }));
vi.mock('@/components/features/game/management', () => ({ GamesList: () => null }));

// The site name in the header is not a heading, so each page has to bring its own main one.
describe('every page has a main heading', () => {
  it.each(['/', '/u/u1/c/c1', '/u/u1/g/g1', '/no/such/page'])('%s', async (path) => {
    render(
      <ToastProvider Entry={Notification}>
        <MemoryRouter initialEntries={[path]}>
          <Routes />
        </MemoryRouter>
      </ToastProvider>,
    );
    expect(await screen.findAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('the error page', () => {
    render(
      <MemoryRouter>
        <ErrorPage title="Broken" message="It broke." />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Broken' })).toBeInTheDocument();
  });
});
