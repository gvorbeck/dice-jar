import { describe, it, expect, vi } from 'vitest';
import { useSiteTitle } from '@dice-jar/browser';
import { SITE } from '@/lib/site';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { GameGuard } from '../GameGuard';

vi.mock('@dice-jar/supporter', () => ({ LockedGame: ({ gameId }: { gameId: string }) => <p>Password for {gameId}</p> }));

// AGENTS.md: every page has a unique title. The description is static in index.html; noindex is the /game/** header in firebase.json.
describe('GameGuard — pages with no game to show', () => {
  it('asks for the password of a locked game', async () => {
    renderWithProviders(
      <GameGuard gameId="long-winter" locked loading={false} error="denied" game={null}>
        {() => null}
      </GameGuard>,
    );
    expect(screen.getByText('Password for long-winter')).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('Locked game — Hearthfire'));
  });

  it('titles the error page', async () => {
    renderWithProviders(
      <GameGuard gameId="long-winter" locked={false} loading={false} error="boom" game={null}>
        {() => null}
      </GameGuard>,
    );
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('Something went wrong — Hearthfire'));
  });

  it('titles the game-not-found page', async () => {
    renderWithProviders(
      <GameGuard gameId="long-winter" locked={false} loading={false} error={null} game={null}>
        {() => null}
      </GameGuard>,
    );
    await waitFor(() => expect(document.title).toBe('Game not found — Hearthfire'));
  });

  // The game can appear (another tab creates it) while the not-found page is open; the page then owns the title.
  it('leaves the title to the content once the game exists', async () => {
    const Content = () => {
      useSiteTitle(SITE, 'GM Playbook — Long Winter');
      return null;
    };
    const { rerender } = renderWithProviders(
      <GameGuard gameId="long-winter" locked={false} loading={false} error={null} game={null}>
        {() => <Content />}
      </GameGuard>,
    );
    await waitFor(() => expect(document.title).toBe('Game not found — Hearthfire'));
    const game = { id: 'long-winter', name: 'Long Winter', createdAt: 1, characters: [] };
    rerender(
      <GameGuard gameId="long-winter" locked={false} loading={false} error={null} game={game}>
        {() => <Content />}
      </GameGuard>,
    );
    await waitFor(() => expect(document.title).toBe('GM Playbook — Long Winter — Hearthfire'));
  });
});
