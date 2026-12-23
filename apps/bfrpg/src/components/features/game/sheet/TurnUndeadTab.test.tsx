import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TurnUndeadTab } from './TurnUndeadTab';

const { party } = vi.hoisted(() => ({ party: vi.fn() }));
vi.mock('@/hooks', () => ({ usePlayerCharacters: party }));

const game = { id: 'g', name: 'G' };
const found = (playerCharacters: object[], rest: object = {}) => ({ playerCharacters, loading: false, error: null, ...rest });
const cleric = { name: 'Marcus', level: 1, hasTurnUndead: true };

afterEach(() => vi.restoreAllMocks());

describe('the Turn Undead tab', () => {
  it('gives each Cleric a column', () => {
    party.mockReturnValue(found([cleric, { name: 'Thorin', level: 3, hasTurnUndead: false }]));
    render(<TurnUndeadTab game={game} />);
    expect(screen.getByRole('columnheader', { name: /Marcus/ })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /Thorin/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
  });

  it('explains an empty table', () => {
    party.mockReturnValue(found([]));
    render(<TurnUndeadTab game={game} />);
    expect(screen.getByText('No Turn Undead Characters')).toBeInTheDocument();
  });

  it('says that characters did not load', () => {
    party.mockReturnValue(found([], { error: 'No connection' }));
    render(<TurnUndeadTab game={game} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to Load Character Data');
  });

  it('says inside the tab, and aloud, that the tab failed', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    party.mockImplementation(() => {
      throw new Error('broken');
    });
    render(<TurnUndeadTab game={game} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });
});
