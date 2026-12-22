import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { allClasses } from '@/data';
import { createMockCharacter } from '@/test/helpers';
import CurrentStatusCard from './CurrentStatusCard';
import HPGainPreview from './HPGainPreview';

// Elves roll no die larger than d6 (Core Rules p. 5).
describe('the hit die named at level-up', () => {
  const elf = createMockCharacter({ class: 'fighter', race: 'elf', level: 2 });
  const gain = { total: 4, roll: 4, constitutionBonus: 0, max: 6, breakdown: '4', isFixed: false };

  it('is the die the race allows', () => {
    render(
      <>
        <CurrentStatusCard character={elf} currentLevel={2} requiredXP={4000} availableClasses={allClasses} />
        <HPGainPreview character={elf} hpGainResult={gain} nextLevel={3} />
      </>,
    );
    expect(screen.getByText('1d6')).toBeInTheDocument();
    expect(screen.getByText(/Roll \(1d6\)/)).toBeInTheDocument();
  });
});
