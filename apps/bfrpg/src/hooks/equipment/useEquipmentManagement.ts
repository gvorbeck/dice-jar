import { useState, useMemo, useCallback } from 'react';
import { useLatest, useToast, useUndoToast } from '@dice-jar/browser';
import type { Equipment, Character, CurrencyType } from '@/types';
import { cleanEquipmentArray, ensureEquipmentAmount, getCharacterSpellSystemType } from '@/utils';
import {
  updateCharacterCurrency,
  payGold,
  calculateTotalGoldValue,
  calculateTotalWeight,
  convertToGoldFromAbbreviation,
  formatCurrency,
  getCurrencyTypeFromAbbreviation,
  type CurrencyAmount,
} from '@/utils/currency';

export const SPELLBOOK = 'Spellbook (128 pages)';

/**
 * Hook for managing equipment during character creation with gold/currency management
 * Used in character creation workflow to handle purchasing equipment with starting gold
 */
export function useEquipmentManagement(character: Character, onCharacterChange: (character: Character) => void) {
  // Defined once coins were rolled, even when the change from purchases left no whole gold piece.
  const [startingGold, setStartingGold] = useState<number | undefined>(
    calculateTotalGoldValue(character.currency) > 0 ? character.currency.gold : undefined,
  );

  // Memoize cleaned equipment to avoid recalculation
  const cleanedEquipment = useMemo(() => cleanEquipmentArray(character.equipment), [character.equipment]);

  // Undo works on the character as it is when pressed, so changes to other fields are kept.
  const latest = useLatest(character);
  const { addToast } = useToast();
  const undoToast = useUndoToast();

  const handleGoldRoll = useCallback(
    // `onUndo` puts back what the caller dropped for the new roll.
    (value: number | undefined, onUndo?: () => void) => {
      if (!value) return; // an emptied box is no new roll
      setStartingGold(value);
      // What the old money bought goes back with it. The free spellbook stays.
      const free = character.equipment.filter((item) => item.name === SPELLBOOK && item.costValue === 0);
      const equipment = free.map((item) => ({ ...item, amount: 1 }));
      const count = (items: typeof equipment) => items.reduce((total, item) => total + item.amount, 0);
      if (count(equipment) < count(character.equipment)) {
        const { equipment: held, currency } = character;
        // A slip in the box starts a new roll too.
        undoToast('Removed the items for the new roll', () => {
          setStartingGold(currency.gold);
          onCharacterChange({ ...latest.current, equipment: held, currency });
          onUndo?.();
        });
      }
      onCharacterChange({
        ...character,
        equipment,
        // A new roll replaces the whole purse.
        currency: { platinum: 0, gold: value, electrum: 0, silver: 0, copper: 0 },
      });
    },
    [character, onCharacterChange, latest, undoToast],
  );

  const handleEquipmentAdd = useCallback(
    (equipment: Equipment) => {
      const costInGold = convertToGoldFromAbbreviation(equipment.costValue, equipment.costCurrency as CurrencyType);

      const currency = payGold(character.currency, costInGold);
      if (!currency) {
        return;
      }
      const existingItem = cleanedEquipment.find((item) => item.name === equipment.name);

      if (existingItem) {
        const updatedEquipment = cleanedEquipment.map((item) =>
          item.name === equipment.name ? { ...item, amount: item.amount + 1 } : item,
        );
        const updatedCharacter = { ...character, currency };
        setStartingGold(updatedCharacter.currency.gold);
        onCharacterChange({
          ...updatedCharacter,
          equipment: updatedEquipment,
        });
      } else {
        const updatedCharacter = { ...character, currency };
        setStartingGold(updatedCharacter.currency.gold);

        const newEquipment = ensureEquipmentAmount(equipment);

        onCharacterChange({
          ...updatedCharacter,
          equipment: [...cleanedEquipment, newEquipment],
        });
      }
    },
    [character, onCharacterChange, cleanedEquipment],
  );

  const handleEquipmentRemove = useCallback(
    (equipmentName: string) => {
      const index = character.equipment.findIndex((item) => item.name === equipmentName && item.amount > 0);
      const existingItem = character.equipment[index];

      if (existingItem) {
        // It is added again at once, so a removal does nothing and its Undo would add a second one.
        if (equipmentName === SPELLBOOK && existingItem.amount === 1 && getCharacterSpellSystemType(character) === 'magic-user') {
          addToast('A Magic-User keeps the spellbook.', 'info');
          return;
        }
        // Determine the refund currency type
        const refundCurrencyType = getCurrencyTypeFromAbbreviation(existingItem.costCurrency);

        // Undo takes the refund back and returns one unit, so it is the opposite of the removal.
        const offerUndo = () =>
          undoToast(`Removed ${equipmentName}`, () => {
            const current = latest.current;
            const coin = refundCurrencyType as keyof CurrencyAmount;
            const held = current.currency[coin as keyof typeof current.currency] || 0;
            // The refunded coins go back when they are still there, else any coins pay.
            // A part of a coin is paid as smaller coins, so that no coin count has a fraction.
            const currency =
              held >= existingItem.costValue && Number.isInteger(existingItem.costValue)
                ? { ...current.currency, [coin]: held - existingItem.costValue }
                : payGold(
                    current.currency,
                    convertToGoldFromAbbreviation(existingItem.costValue, existingItem.costCurrency as CurrencyType),
                  );
            if (!currency) {
              addToast(`Not enough money to undo removing ${equipmentName}.`, 'error');
              return;
            }
            const charged = { ...current, currency };
            // A free item moves no coins, so it must not look like a roll of 0.
            if (existingItem.costValue > 0) setStartingGold(currency.gold);

            const equipment = [...current.equipment];
            const at = equipment.findIndex((item) => item.name === equipmentName);
            const found = equipment[at];
            if (found) equipment[at] = { ...found, amount: found.amount + 1 };
            else equipment.splice(Math.min(index, equipment.length), 0, { ...existingItem, amount: 1 });
            onCharacterChange({ ...charged, equipment });
          });

        if (existingItem.amount > 1) {
          const updatedEquipment = character.equipment.map((item) =>
            item.name === equipmentName ? { ...item, amount: item.amount - 1 } : item,
          );

          // Refund in original currency
          const currentAmount = character.currency[refundCurrencyType as keyof typeof character.currency] || 0;
          const updatedCharacter = updateCharacterCurrency(
            character,
            refundCurrencyType as keyof CurrencyAmount,
            currentAmount + existingItem.costValue,
          );

          // Only update starting gold if we're refunding gold
          if (refundCurrencyType === 'gold' && existingItem.costValue > 0) {
            setStartingGold(updatedCharacter.currency.gold);
          }

          onCharacterChange({
            ...updatedCharacter,
            equipment: updatedEquipment,
          });
          offerUndo();
        } else {
          const updatedEquipment = character.equipment.filter((item) => item.name !== equipmentName);

          // Refund in original currency
          const currentAmount = character.currency[refundCurrencyType as keyof typeof character.currency] || 0;
          const updatedCharacter = updateCharacterCurrency(
            character,
            refundCurrencyType as keyof CurrencyAmount,
            currentAmount + existingItem.costValue,
          );

          // Only update starting gold if we're refunding gold
          if (refundCurrencyType === 'gold' && existingItem.costValue > 0) {
            setStartingGold(updatedCharacter.currency.gold);
          }

          onCharacterChange({
            ...updatedCharacter,
            equipment: updatedEquipment,
          });
          offerUndo();
        }
      }
    },
    [character, onCharacterChange, latest, addToast, undoToast],
  );

  const totalWeight = useMemo(() => {
    const weight = calculateTotalWeight(cleanedEquipment);
    return Math.round(weight * 10) / 10;
  }, [cleanedEquipment]);

  const totalValue = useMemo(() => {
    const value = cleanedEquipment.reduce((total, item) => {
      const itemValueInGold = convertToGoldFromAbbreviation(item.costValue * item.amount, item.costCurrency as CurrencyType);
      return total + itemValueInGold;
    }, 0);
    return Math.round(value * 100) / 100;
  }, [cleanedEquipment]);

  const getStatusMessage = useCallback(() => {
    const itemCount = cleanedEquipment.length;
    const formattedCurrency = formatCurrency(character.currency);
    const worth = calculateTotalGoldValue(character.currency);
    if (worth > 0 && itemCount > 0) {
      return `${itemCount} items, ${formattedCurrency} remaining`;
    } else if (worth > 0) {
      return `${formattedCurrency} available`;
    }
    return '';
  }, [cleanedEquipment.length, character.currency]);

  return {
    startingGold,
    handleGoldRoll,
    handleEquipmentAdd,
    handleEquipmentRemove,
    totalWeight,
    totalValue,
    cleanedEquipment,
    getStatusMessage,
  };
}
