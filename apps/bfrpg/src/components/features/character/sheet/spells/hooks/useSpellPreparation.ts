import { useCallback, useMemo } from 'react';
import { useLatest, useUndoableRemove } from '@dice-jar/browser';
import type { Character, Spell } from '@/types';

interface UseSpellPreparationProps {
  character: Character | undefined;
  onCharacterChange: ((character: Character) => void) | undefined;
  availableSpells: Record<number, Spell[]>;
}

interface UseSpellPreparationResult {
  preparedSpells: Spell[];
  handleSpellPreparation: (slotLevel: number, slotIndex: number, spellName: string) => void;
  clearSpellPreparation: (slotLevel: number, slotIndex: number) => void;
  /** Removes a known or custom spell by its place in the character's spells. */
  removeSpell: (index: number) => void;
  getPreparedSpellForSlot: (slotLevel: number, slotIndex: number) => Spell | null;
}

export function useSpellPreparation({
  character,
  onCharacterChange,
  availableSpells,
}: UseSpellPreparationProps): UseSpellPreparationResult {
  // Extract spells to match compiler's inferred dependencies
  const characterSpells = character?.spells;

  // Get prepared spells (those with preparation metadata)
  const preparedSpells = useMemo(() => {
    if (!characterSpells) return [];
    return characterSpells.filter((spell) => spell.preparation);
  }, [characterSpells]);

  const handleSpellPreparation = useCallback(
    (slotLevel: number, slotIndex: number, spellName: string) => {
      if (!character || !onCharacterChange) return;

      const selectedSpell = availableSpells[slotLevel]?.find((spell) => spell.name === spellName);
      if (!selectedSpell) return;

      const currentSpells = character.spells || [];

      // Remove any existing spell prepared in this slot
      const filteredSpells = currentSpells.filter(
        (spell) => !(spell.preparation?.slotLevel === slotLevel && spell.preparation?.slotIndex === slotIndex),
      );

      // Add the new prepared spell
      const newPreparedSpell: Spell = {
        ...selectedSpell,
        preparation: {
          slotLevel,
          slotIndex,
        },
      };

      onCharacterChange({
        ...character,
        spells: [...filteredSpells, newPreparedSpell],
      });
    },
    [character, onCharacterChange, availableSpells],
  );

  // Undo puts the spell back with its slot, on the character as it is when pressed, so a spell prepared since is kept.
  const latest = useLatest(character);
  const removeWithUndo = useUndoableRemove();

  const clearSpellPreparation = useCallback(
    (slotLevel: number, slotIndex: number) => {
      if (!character || !onCharacterChange) return;

      const currentSpells = character.spells || [];
      const index = currentSpells.findIndex(
        (spell) => spell.preparation?.slotLevel === slotLevel && spell.preparation?.slotIndex === slotIndex,
      );
      const item = currentSpells[index];
      if (!item) return;

      removeWithUndo({
        label: item.name,
        index,
        item,
        update: (change) => {
          const current = latest.current;
          if (!current) return;
          const list = current.spells || [];
          // A spell prepared into this slot since keeps it: Undo must not put the cleared one beside it.
          const taken = list.some((x) => x.preparation?.slotLevel === slotLevel && x.preparation?.slotIndex === slotIndex);
          onCharacterChange({ ...current, spells: change(list).filter((x) => x !== item || !taken) });
        },
      });
    },
    [character, onCharacterChange, removeWithUndo, latest],
  );

  // A known or custom spell, not a copy of it in a slot.
  const removeSpell = useCallback(
    (index: number) => {
      const item = character?.spells?.[index];
      if (!item || item.preparation || !onCharacterChange) return;

      removeWithUndo({
        label: item.name,
        index,
        item,
        update: (change) => {
          const current = latest.current;
          if (current) onCharacterChange({ ...current, spells: change(current.spells || []) });
        },
      });
    },
    [character, onCharacterChange, removeWithUndo, latest],
  );

  const getPreparedSpellForSlot = useCallback(
    (slotLevel: number, slotIndex: number): Spell | null => {
      return (
        preparedSpells.find((spell) => spell.preparation?.slotLevel === slotLevel && spell.preparation?.slotIndex === slotIndex) || null
      );
    },
    [preparedSpells],
  );

  return {
    preparedSpells,
    handleSpellPreparation,
    clearSpellPreparation,
    removeSpell,
    getPreparedSpellForSlot,
  };
}
