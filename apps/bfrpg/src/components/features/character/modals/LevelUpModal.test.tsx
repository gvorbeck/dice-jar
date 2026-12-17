import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LevelUpModal from './LevelUpModal';
import type { Character, Class } from '@/types';

vi.mock('@/hooks', () => ({
  useHPGain: () => ({
    hpGainResult: { total: 4 },
    error: null,
    clearError: () => {},
    rerollHP: () => {},
    setCustomHP: () => {},
  }),
}));
vi.mock('../sheet/level-up/CurrentStatusCard', () => ({ default: () => null }));
vi.mock('../sheet/level-up/HPGainPreview', () => ({ default: () => null }));
vi.mock('../sheet/level-up/LevelUpRequirements', () => ({ default: () => null }));

const fighter = { id: 'fighter', name: 'Fighter', experienceTable: { 2: 2000 } } as unknown as Class;

describe('LevelUpModal', () => {
  it('adds the rolled hit points to current and max, with no heal (Core Rules p. 4, p. 59)', async () => {
    const onLevelUp = vi.fn<(updated: Character) => void>();
    const character = { name: 'Bran', class: 'fighter', level: 1, xp: 2000, hp: { max: 10, current: 3 } } as unknown as Character;
    render(<LevelUpModal isOpen onClose={() => {}} character={character} classes={[fighter]} onLevelUp={onLevelUp} />);

    await userEvent.click(screen.getByRole('button', { name: 'Level Up!' }));

    await waitFor(() => expect(onLevelUp).toHaveBeenCalled());
    expect(onLevelUp).toHaveBeenCalledWith(expect.objectContaining({ hp: expect.objectContaining({ max: 14, current: 7 }) }));
  });
});
