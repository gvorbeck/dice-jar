import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import CombatControls from './CombatControls';

const props = {
  currentCombatantsCount: 2,
  round: 1,
  onStartCombat: vi.fn(),
  onNextTurn: vi.fn(),
  onEndCombat: vi.fn(),
};

describe('CombatControls', () => {
  it('shows the keyboard shortcuts as a hint while combat runs', () => {
    render(<CombatControls {...props} isCombatActive />);
    expect(screen.getByText('Shortcuts: Space or right arrow (next turn)').closest('p')).toHaveClass('hint');
  });

  it('shows no shortcuts before combat starts', () => {
    render(<CombatControls {...props} isCombatActive={false} />);
    expect(screen.queryByText(/Shortcuts/)).toBeNull();
  });
});
