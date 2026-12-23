import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components'; // and the UI barrel before the component: its modules import each other too
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider } from '@dice-jar/browser';
import { createMockCharacter } from '@/test/helpers';
import type { EquipmentPack } from '@/types';
import packs from '@/data/equipment/equipmentPacks.json';
import EquipmentStep from './EquipmentStep';

const undoToast = vi.fn<(message: string, undo: () => void) => void>();
vi.mock('@dice-jar/browser', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useUndoToast: () => undoToast,
}));
vi.mock('./EquipmentPackSelector', () => ({
  default: ({ onPackSelected }: { onPackSelected: (pack: EquipmentPack) => void }) => (
    <button onClick={() => onPackSelected(packs[0] as EquipmentPack)}>Take the pack</button>
  ),
}));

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

  it('shows the pack as equipped again after Undo of a new gold roll', async () => {
    const onCharacterChange = vi.fn();
    const character = createMockCharacter({ currency: { gold: 100 }, equipment: [] });
    const ui = (held: typeof character) => (
      <ToastProvider Entry={() => null}>
        <EquipmentStep character={held} onCharacterChange={onCharacterChange} />
      </ToastProvider>
    );
    const { rerender } = render(ui(character));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Take the pack' })));
    rerender(ui(onCharacterChange.mock.lastCall![0]));
    const gold = screen.getByLabelText('Result of 3d6*10 roll');
    act(() => gold.focus());
    fireEvent.change(gold, { target: { value: '90' } });
    act(() => gold.blur());
    expect(screen.getByRole('button', { name: 'Take the pack' })).toBeInTheDocument();
    act(() => undoToast.mock.lastCall![1]());
    expect(screen.queryByRole('button', { name: 'Take the pack' })).not.toBeInTheDocument();
  });
});
