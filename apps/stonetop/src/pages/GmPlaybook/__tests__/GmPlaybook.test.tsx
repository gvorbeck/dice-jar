import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '@/test/renderWithProviders';
import { GmPlaybook } from '../GmPlaybook';
import type { GameSession, Threat } from '@/model';

const addThreat = vi.fn<(t: Threat) => Promise<void>>();
const updateThreat = vi.fn();
const removeThreat = vi.fn();

const mockGame: GameSession = {
  id: 'game-1',
  name: 'The Long Road',
  createdAt: 0,
  characters: [],
  threatList: [{ id: 't1', name: 'Blight', type: 'affliction', tracker: 'homefront' }],
};

vi.mock('@/lib/useGame', () => ({
  useGame: () => ({
    game: mockGame,
    loading: false,
    error: null,
    updateContent: vi.fn(),
    updateIWonder: vi.fn(),
    logRoll: vi.fn(),
    updateNotes: vi.fn(),
    claimNotesLock: vi.fn(),
    refreshNotesLock: vi.fn(),
    releaseNotesLock: vi.fn(),
    addThreat,
    updateThreat,
    removeThreat,
  }),
}));

beforeEach(() => {
  addThreat.mockReset().mockResolvedValue(undefined);
  window.location.hash = '';
});

// The tabs read the browser hash, not the router's.
const renderPage = (hash = '') => {
  window.location.hash = hash;
  return renderRoute(<GmPlaybook />, '/game/game-1/gm', '/game/:id/gm');
};

describe('GmPlaybook threats', () => {
  it('has a Threats tab between Session and World', () => {
    renderPage();
    const names = screen.getAllByRole('tab').map((t) => t.textContent);
    const at = names.findIndex((n) => n?.startsWith('Threats'));
    expect(names[at - 1]).toMatch(/^Session/);
    expect(names[at + 1]).toMatch(/^World/);
  });

  it('lists the threats of the game in the Threats tab and adds one', async () => {
    renderPage('#threats');
    expect(screen.getByRole('button', { name: /Blight/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /add threat/i }));
    await userEvent.type(screen.getByRole('textbox', { name: /^name/i }), 'Wolves');
    await userEvent.click(screen.getByRole('button', { name: /save threat/i }));
    expect(addThreat).toHaveBeenCalledWith(expect.objectContaining({ name: 'Wolves' }));
  });

  it('keeps the threat guide in the Reference tab, with the moves of every type', () => {
    renderPage('#reference');
    expect(screen.getByRole('heading', { name: 'Threat moves' })).toBeInTheDocument();
    for (const type of ['Affliction', 'Beast', 'Institution', 'MacGuffin', 'Magical entity', 'Rabble', 'Villain', 'Wildcard'])
      expect(screen.getByRole('heading', { name: type })).toBeInTheDocument();
  });
});

describe('GmPlaybook session tab', () => {
  it('puts Content in the right column, under I Wonder…', () => {
    renderPage('#session');
    const column = (title: string) => screen.getByText(title).closest('.playbook-columns__col');
    expect(column('Content')).toBe(column('I Wonder…'));
    expect(column('Content')).not.toBe(column('Flow of Play'));
  });
});
