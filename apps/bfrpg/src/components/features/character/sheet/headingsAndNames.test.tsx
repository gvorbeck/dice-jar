import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@dice-jar/browser';
import { createMockCharacter } from '@/test/helpers';
import RollableButton from '@/components/domain/dice/RollableButton';
import AbilityScores from './AbilityScores';
import ClassSkills from './ClassSkills';

const show = (ui: React.ReactNode) => render(<ToastProvider Entry={() => null}>{ui}</ToastProvider>);
vi.mock('@/hooks/dice/useDiceRoll', () => ({ useDiceRoll: () => ({ rollAbility: vi.fn(), rollPercentile: vi.fn() }) }));

describe('what a screen reader and a voice command get', () => {
  it('names a roll button with its words, and describes it with the tooltip', () => {
    show(<RollableButton label="Melee" value="+2" tooltip="Click to roll melee attack" />);
    expect(screen.getByRole('button', { name: 'Melee +2' })).toHaveAccessibleDescription('Click to roll melee attack');
  });

  it('starts the name of an ability card with its words', () => {
    show(<AbilityScores character={createMockCharacter()} />);
    expect(screen.getByRole('button', { name: /^STR \d+ [+-]?\d+ Strength/ })).toBeInTheDocument();
  });

  it('gives the ability scores one heading', () => {
    show(<AbilityScores character={createMockCharacter()} />);
    expect(screen.getByRole('heading', { level: 2, name: /^Ability Scores/ })).toBeInTheDocument();
  });

  it('keeps the skill details one level under their section', async () => {
    show(<ClassSkills character={createMockCharacter({ class: 'thief' })} />);
    await userEvent.click(screen.getByRole('button', { name: /Show .* Details/ }));
    expect(screen.getByRole('heading', { level: 3, name: /Descriptions/ })).toBeInTheDocument();
  });
});
