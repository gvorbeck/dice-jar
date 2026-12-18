import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TreasureGeneratorModal from './TreasureGeneratorModal';

const generate = vi.hoisted(() => vi.fn());
vi.mock('@/utils', async (orig) => ({ ...(await orig<object>()), generateTreasure: generate }));
vi.mock('@dice-jar/browser', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ addToast: vi.fn() }) }));

const EMPTY = {
  type: 'Lair',
  level: 'H',
  copper: 0,
  silver: 0,
  electrum: 0,
  gold: 0,
  platinum: 0,
  gemsAndJewelry: [],
  magicItems: [],
  description: 'x',
  breakdown: [],
};

describe('TreasureGeneratorModal', () => {
  beforeEach(() => {
    generate.mockReset();
    generate.mockImplementation(() => {
      throw new Error('boom');
    });
  });

  // Core Rules p. 164: Type H is dragon treasure, and its chances depend on the dragon's age category and hit dice.
  it('asks for the dragon age category and hit dice for Type H only, and passes them on', async () => {
    const user = userEvent.setup();
    generate.mockReturnValue(EMPTY);
    render(<TreasureGeneratorModal isOpen onClose={() => {}} />);
    expect(screen.queryByLabelText('Dragon hit dice')).toBeNull();

    await user.selectOptions(screen.getByLabelText('Lair Type'), 'H');
    await user.selectOptions(screen.getByLabelText('Dragon age category'), '5');
    const hitDice = screen.getByLabelText('Dragon hit dice');
    await user.clear(hitDice);
    await user.type(hitDice, '9');
    await user.click(screen.getByRole('button', { name: 'Generate treasure' }));

    expect(generate).toHaveBeenCalledWith('lair', 'H', { age: 5, hitDice: 9 });
  });

  it('links the Generate button to the visible error', async () => {
    render(<TreasureGeneratorModal isOpen onClose={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Generate treasure' }));
    const id = screen.getByRole('button', { name: 'Generate treasure' }).getAttribute('aria-describedby');
    expect(id).toBe('generation-error');
    expect(document.getElementById(id as string)).toHaveTextContent('boom');
  });
});
