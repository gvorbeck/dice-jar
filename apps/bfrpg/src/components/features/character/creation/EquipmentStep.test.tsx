import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components'; // and the UI barrel before the component: its modules import each other too
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { createMockCharacter } from '@/test/helpers';
import EquipmentStep from './EquipmentStep';

vi.mock('@dice-jar/browser', async (load) => ({
  ...(await load<typeof import('@dice-jar/browser')>()),
  useToast: () => ({ addToast: vi.fn() }),
  useUndoableRemove: () => vi.fn(),
}));

describe('EquipmentStep', () => {
  // Removal refunds the price, so a free spellbook must have none.
  it('gives a Magic-User a spellbook worth no gold', () => {
    const onCharacterChange = vi.fn();
    render(<EquipmentStep character={createMockCharacter({ class: 'magic-user', equipment: [] })} onCharacterChange={onCharacterChange} />);
    expect(onCharacterChange.mock.lastCall![0].equipment).toEqual([
      expect.objectContaining({ name: 'Spellbook (128 pages)', costValue: 0 }),
    ]);
  });
});
