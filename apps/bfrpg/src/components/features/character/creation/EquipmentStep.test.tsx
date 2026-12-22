import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components'; // and the UI barrel before the component: its modules import each other too
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ToastProvider } from '@dice-jar/browser';
import { createMockCharacter } from '@/test/helpers';
import EquipmentStep from './EquipmentStep';

describe('EquipmentStep', () => {
  // Removal refunds the price, so a free spellbook must have none.
  it('gives a Magic-User a spellbook worth no gold', () => {
    const onCharacterChange = vi.fn();
    render(
      <ToastProvider Entry={() => null}>
        <EquipmentStep character={createMockCharacter({ class: 'magic-user', equipment: [] })} onCharacterChange={onCharacterChange} />
      </ToastProvider>,
    );
    expect(onCharacterChange.mock.lastCall![0].equipment).toEqual([
      expect.objectContaining({ name: 'Spellbook (128 pages)', costValue: 0 }),
    ]);
  });
});
