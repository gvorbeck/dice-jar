import { useState, useCallback } from 'react';
import { LEVEL_UP_CONSTANTS } from '@/constants';
import type { Character, Class, HPGainResult } from '@/types';
import { calculateHitDie, dieSize, fixedHPGain, isCustomClass, getErrorMessage } from '@/utils';
import { roll } from '@dice-jar/dice';

interface UseHPGainProps {
  character: Character;
  primaryClass: Class | null;
  hasRequiredXP: boolean;
  isOpen: boolean;
  nextLevel: number;
}

export function useHPGain({ character, primaryClass, hasRequiredXP, isOpen, nextLevel }: UseHPGainProps) {
  const [generatedHPGain, setGeneratedHPGain] = useState<HPGainResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [prevHasRequiredXP, setPrevHasRequiredXP] = useState(hasRequiredXP);
  const [hasGeneratedForSession, setHasGeneratedForSession] = useState(false);

  // Check if this is a custom class
  const isCustomClassCharacter = character.class ? isCustomClass(character.class) : false;

  // Handle state transitions during render (React docs recommended pattern)
  if (isOpen !== prevIsOpen || hasRequiredXP !== prevHasRequiredXP) {
    setPrevIsOpen(isOpen);
    setPrevHasRequiredXP(hasRequiredXP);

    if (!isOpen || !hasRequiredXP) {
      // Reset when modal closes or requirements not met
      if (generatedHPGain !== null || error !== null) {
        setGeneratedHPGain(null);
        setError(null);
      }
      if (hasGeneratedForSession) {
        setHasGeneratedForSession(false);
      }
    }
  }

  // Generate HP gain when modal opens and conditions are right (one-time per session)
  if (isOpen && hasRequiredXP && !generatedHPGain && !hasGeneratedForSession && (isCustomClassCharacter || primaryClass)) {
    setHasGeneratedForSession(true);
    try {
      const result = rollHPGain(character, isCustomClassCharacter ? undefined : primaryClass!, nextLevel);
      setGeneratedHPGain(result);
      setError(null);
    } catch (err) {
      const errorMessage = getErrorMessage(err, 'Failed to calculate HP gain');
      setError(errorMessage);
      console.error('HP gain calculation error:', err);
    }
  }

  // Re-roll HP gain
  const rerollHP = useCallback(() => {
    if (!hasRequiredXP || !isOpen) return;

    if (!isCustomClassCharacter && !primaryClass) return;

    try {
      const result = rollHPGain(character, isCustomClassCharacter ? undefined : primaryClass!, nextLevel);
      setGeneratedHPGain(result);
      setError(null);
    } catch (err) {
      const errorMessage = getErrorMessage(err, 'Failed to calculate HP gain');
      setError(errorMessage);
      console.error('HP gain re-roll error:', err);
    }
  }, [character, primaryClass, hasRequiredXP, isOpen, nextLevel, isCustomClassCharacter]);

  // Set custom HP value
  const setCustomHP = useCallback(
    (customTotal: number) => {
      if (!generatedHPGain) return;

      // Ensure minimum of 1 HP
      const validTotal = Math.max(1, customTotal);

      setGeneratedHPGain({
        ...generatedHPGain,
        roll: null,
        constitutionBonus: null,
        total: validTotal,
        breakdown: `Manual entry: ${validTotal}`,
      });
    },
    [generatedHPGain],
  );

  return {
    hpGainResult: generatedHPGain,
    error,
    clearError: () => setError(null),
    rerollHP,
    setCustomHP,
  };
}

/** A custom class has no class data: its die is kept on the character. The race can cap or raise a standard class die. */
function rollHPGain(character: Character, primaryClass: Class | undefined, nextLevel: number): HPGainResult {
  const hitDie = primaryClass ? (calculateHitDie(character) ?? primaryClass.hitDie) : character.hp.die || '1d6';
  return calculateHPGain(character, hitDie, fixedHPGain(primaryClass?.id ?? ''), nextLevel);
}

function calculateHPGain(character: Character, hitDie: string, fixedGain: number, nextLevel: number): HPGainResult {
  const sides = dieSize(hitDie);
  if (!sides) throw new Error(`Invalid hit die format: ${hitDie}`);

  // After level 9, characters get fixed HP
  if (character.level >= LEVEL_UP_CONSTANTS.FIXED_HP_LEVEL_THRESHOLD) {
    return {
      roll: null,
      constitutionBonus: null,
      total: fixedGain,
      max: null,
      breakdown: `Fixed HP gain (level ${nextLevel}): ${fixedGain}`,
      isFixed: true,
    };
  }

  // Levels 1-9: Roll hit die and add Constitution modifier
  const constitutionModifier = character.abilities.constitution.modifier;
  const diceResult = roll(hitDie);
  const totalGain = Math.max(1, diceResult.total + constitutionModifier);

  return {
    roll: diceResult.total,
    constitutionBonus: constitutionModifier,
    total: totalGain,
    max: sides + constitutionModifier,
    breakdown: `${diceResult.breakdown} + ${constitutionModifier} (Con) = ${totalGain}`,
    isFixed: false,
  };
}
