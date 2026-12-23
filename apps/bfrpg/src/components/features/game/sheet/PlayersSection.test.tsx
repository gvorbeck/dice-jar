import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GamePlayer } from '@/types';
import { PlayersSection } from './PlayersSection';

vi.mock('@/hooks', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useDataResolver: () => ({ getResolvedData: () => ({ characterName: 'Brom' }), isLoading: false }),
}));
vi.mock('@/components/ui/core/layout', () => ({
  SectionWrapper: ({ title, children }: { title: ReactNode; children: ReactNode }) => (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  ),
}));
vi.mock('./PlayerCard', () => ({
  PlayerCard: ({ player, onDelete }: { player: GamePlayer; onDelete?: (p: GamePlayer) => void }) => (
    <button onClick={() => onDelete?.(player)}>remove {player.character}</button>
  ),
}));

const players: GamePlayer[] = [{ user: 'u1', character: 'c1' }];

describe('PlayersSection', () => {
  it('has one heading, the title on the screen', () => {
    render(<PlayersSection players={players} />);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Players (1)');
  });

  it('removes a player only after REMOVE is typed', async () => {
    const onDeletePlayer = vi.fn();
    const user = userEvent.setup();
    render(<PlayersSection players={players} onDeletePlayer={onDeletePlayer} />);
    await user.click(screen.getByRole('button', { name: 'remove c1' }));
    expect(screen.getByRole('alertdialog', { name: 'Remove this player?' })).toHaveTextContent('Brom');
    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Type REMOVE to confirm' }), 'remove');
    await user.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onDeletePlayer).toHaveBeenCalledWith(players[0]);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('keeps the player when the dialog is cancelled', async () => {
    const onDeletePlayer = vi.fn();
    const user = userEvent.setup();
    render(<PlayersSection players={players} onDeletePlayer={onDeletePlayer} />);
    await user.click(screen.getByRole('button', { name: 'remove c1' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onDeletePlayer).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
