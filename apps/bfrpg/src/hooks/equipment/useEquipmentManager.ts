import { useCallback, useMemo } from 'react';
import { useLatest, useUndoToast, useUndoableRemove } from '@dice-jar/browser';
import type { Equipment, Character, CurrencyType } from '@/types';
import {
  cleanEquipmentArray,
  ensureEquipmentAmount,
  isArmorItem,
  isShieldItem,
  isWearableItem,
  formatWeight,
  formatCost,
} from '@/utils/equipment';
import { convertToGoldFromAbbreviation, updateCharacterCurrency } from '@/utils/currency';

/**
 * Core hook for equipment operations on existing characters
 * Includes BFRPG-compliant carrying capacity and encumbrance calculations
 * Used in character sheets and inventory management
 *
 * @param character - The current character (can be undefined)
 * @param onEquipmentChange - Callback to update the character's equipment, and its currency when gold was spent
 * @returns Equipment management utilities including carrying capacity and encumbrance
 */
function useEquipmentManagerCore(
  character: Character | undefined,
  onEquipmentChange?: (equipment: Equipment[], currency?: Character['currency']) => void,
) {
  // Memoized clean equipment array to avoid repeated calculations
  const cleanedEquipment = useMemo(() => {
    return character ? cleanEquipmentArray(character.equipment) : [];
  }, [character]);
  // The inventory with one more item: a new row, or one more on the row of the same name.
  const withItem = useCallback(
    (newEquipment: Equipment): Equipment[] => {
      const existingIndex = cleanedEquipment.findIndex((item) => item.name === newEquipment.name);

      if (existingIndex >= 0) {
        const updatedEquipment = [...cleanedEquipment];
        const existingItem = updatedEquipment[existingIndex];

        if (existingItem) {
          updatedEquipment[existingIndex] = {
            ...existingItem,
            amount: existingItem.amount + newEquipment.amount,
          };
        }
        return updatedEquipment;
      }
      return [...cleanedEquipment, ensureEquipmentAmount(newEquipment)];
    },
    [cleanedEquipment],
  );

  // Loot: the item is free.
  const addEquipmentToInventory = useCallback(
    (newEquipment: Equipment) => {
      if (!onEquipmentChange || !character) return;
      onEquipmentChange(withItem(newEquipment));
    },
    [withItem, onEquipmentChange, character],
  );

  // Buy: the cost comes out of gold, as in character creation, and item and gold save together.
  // shortcut: only gold pays, so a character with silver and no gold cannot buy; upgrade when a player asks to pay with any coin.
  const buyEquipment = useCallback(
    (newEquipment: Equipment) => {
      if (!onEquipmentChange || !character) return;
      const cost = convertToGoldFromAbbreviation(newEquipment.costValue * newEquipment.amount, newEquipment.costCurrency as CurrencyType);
      if (character.currency.gold < cost) return;
      const { currency } = updateCharacterCurrency(character, 'gold', character.currency.gold - cost);
      onEquipmentChange(withItem(newEquipment), currency);
    },
    [withItem, onEquipmentChange, character],
  );

  // Undo works on the equipment as it is when pressed, so changes made since are kept.
  const latestEquipment = useLatest(character?.equipment);
  const undoToast = useUndoToast();
  const removeWithUndo = useUndoableRemove();

  const removeEquipmentFromInventory = useCallback(
    (index: number) => {
      if (!onEquipmentChange || !character) return;

      // The index is into character.equipment, like update and toggle: cleanedEquipment drops empty items and shifts it.
      const item = character.equipment[index];

      if (!item) return;

      if (item.amount > 1) {
        // Decrease amount by 1
        const updatedEquipment = [...character.equipment];
        updatedEquipment[index] = {
          ...item,
          amount: item.amount - 1,
        };
        onEquipmentChange(updatedEquipment);
        // Undo gives the one unit back, wherever the row is now; a row removed since comes back as one unit.
        undoToast(`Removed 1 ${item.name}`, () => {
          const current = [...(latestEquipment.current ?? [])];
          const at = current.findIndex((e) => e.name === item.name);
          const found = current[at];
          if (found) current[at] = { ...found, amount: found.amount + 1 };
          else current.push({ ...item, amount: 1 });
          onEquipmentChange(current);
        });
        return;
      }

      // Remove item completely if amount is 1 or less
      removeWithUndo({
        label: item.name,
        index,
        item,
        update: (change) => onEquipmentChange(change(latestEquipment.current ?? [])),
      });
    },
    [onEquipmentChange, character, undoToast, removeWithUndo, latestEquipment],
  );

  const updateEquipmentInInventory = useCallback(
    (index: number, updates: Partial<Equipment>) => {
      if (!onEquipmentChange || !character) return;

      const updatedEquipment = [...character.equipment];
      const currentItem = updatedEquipment[index];
      if (currentItem) {
        updatedEquipment[index] = { ...currentItem, ...updates };
        onEquipmentChange(updatedEquipment);
      }
    },
    [character, onEquipmentChange],
  );

  const toggleWearing = useCallback(
    (index: number) => {
      if (!onEquipmentChange || !character) return;

      const updatedEquipment = [...character.equipment];
      const item = updatedEquipment[index];

      if (!item) return;

      if (isWearableItem(item)) {
        const newWearingState = !item.wearing;

        if (newWearingState) {
          // If we're equipping this item, unequip any other item of the same type
          if (isArmorItem(item)) {
            // Unequip any currently worn armor
            updatedEquipment.forEach((equipItem, i) => {
              if (i !== index && equipItem.wearing && isArmorItem(equipItem)) {
                updatedEquipment[i] = { ...equipItem, wearing: false };
              }
            });
          } else if (isShieldItem(item)) {
            // Unequip any currently worn shield
            updatedEquipment.forEach((equipItem, i) => {
              if (i !== index && equipItem.wearing && isShieldItem(equipItem)) {
                updatedEquipment[i] = { ...equipItem, wearing: false };
              }
            });
          }
        }

        // Toggle the current item's wearing state
        updatedEquipment[index] = {
          ...item,
          wearing: newWearingState,
        };

        onEquipmentChange(updatedEquipment);
      }
    },
    [character, onEquipmentChange],
  );

  return {
    addEquipmentToInventory,
    buyEquipment,
    removeEquipmentFromInventory,
    updateEquipmentInInventory,
    toggleWearing,
    isArmorItem,
    isShieldItem,
    isWearableItem,
    formatWeight,
    formatCost,
  };
}

/**
 * Public hook for equipment operations that handles optional characters
 * Provides safer operations when character is undefined
 *
 * @param character - The current character (optional)
 * @param onEquipmentChange - Callback to update the character's equipment, and its currency when gold was spent
 * @returns Equipment management utilities including carrying capacity and encumbrance
 */
export function useEquipmentManager(
  character: Character | undefined,
  onEquipmentChange?: (equipment: Equipment[], currency?: Character['currency']) => void,
) {
  // Use the core hook but with safer guard clauses
  const result = useEquipmentManagerCore(character, onEquipmentChange);

  // Return the result with null object pattern applied for undefined character
  return character
    ? result
    : {
        addEquipmentToInventory: () => {},
        buyEquipment: () => {},
        removeEquipmentFromInventory: () => {},
        updateEquipmentInInventory: () => {},
        toggleWearing: () => {},
        isArmorItem,
        isShieldItem,
        isWearableItem,
        formatWeight,
        formatCost,
      };
}
