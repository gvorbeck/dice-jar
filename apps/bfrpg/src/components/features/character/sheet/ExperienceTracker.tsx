import { Button, Field } from '@dice-jar/browser';
import React, { useState, useId, useEffect } from 'react';

import { LevelUpModal } from '@/components/modals/LazyModals';
import { canLevelUp, hasCustomClasses, getXPToNextLevel, getExperienceBonusPercent } from '@/utils';
import type { Character, Class } from '@/types';
import './ExperienceTracker.css';

interface ExperienceTrackerProps {
  /** The character whose XP to track */
  character: Character & { id?: string };
  /** Available classes for level calculation */
  classes: Class[];
  /** Callback when XP changes */
  onChange?: (xp: number) => void;
  /** Callback when full character updates (level up) */
  onCharacterChange?: (character: Character) => void;
  /** Additional props for the container div */
  containerProps?: React.HTMLAttributes<HTMLDivElement>;
}

// Simple math expression evaluator. A +N is XP earned, so a race's bonus goes on it (rounded down); setting a total or taking away does not.
// null for text that is none of these.
const evaluateExpression = (expr: string, currentValue: number, bonusPercent = 0): number | null => {
  // Commas only between groups of three, so that 1,500 is not read as 1 and a mistype changes nothing.
  const match = /^([+-]?)(\d{1,3}(?:,\d{3})+|\d+)(?:xp)?$/i.exec(expr.replace(/\s/g, ''));
  if (!match) return null;
  const [, operation, digits = ''] = match;
  const number = Number(digits.replaceAll(',', ''));
  if (operation === '+') return currentValue + Math.floor((number * (100 + bonusPercent)) / 100);
  return operation === '-' ? currentValue - number : number;
};

const ExperienceTracker: React.FC<ExperienceTrackerProps> = ({ character, classes, onChange, onCharacterChange, containerProps }) => {
  const [inputValue, setInputValue] = useState(character.xp.toString());
  const [isLevelUpModalOpen, setIsLevelUpModalOpen] = useState(false);
  const [refused, setRefused] = useState(false);
  const componentId = useId();
  const inputId = `${componentId}-input`;
  const buttonId = `${componentId}-button`;
  const labelId = `${componentId}-label`;

  // Sync input value with character XP
  useEffect(() => {
    setInputValue(character.xp.toString());
  }, [character.xp]);

  // Check if character can level up using utility function
  const isLevelUpEnabled = canLevelUp(character, classes);
  const bonusPercent = getExperienceBonusPercent(character);

  // Calculate XP needed to reach next level for standard classes
  const xpToNextLevel = !hasCustomClasses(character) ? getXPToNextLevel(character, classes) : null;
  const handleInputChange = (value: string) => {
    setInputValue(value);
    setRefused(false);
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      handleInputSubmit();
    }
  };

  const handleInputSubmit = () => {
    const newXP = evaluateExpression(inputValue, character.xp, bonusPercent);
    setRefused(newXP === null);
    const clampedXP = Math.max(0, newXP ?? character.xp); // Ensure XP doesn't go negative

    setInputValue(clampedXP.toString());
    onChange?.(clampedXP);
  };

  const handleInputFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    event.target.select(); // Highlight the value when clicked
  };

  const handleInputBlur = () => {
    // Submit changes if input value is different, then reset to actual value
    if (inputValue !== character.xp.toString()) {
      handleInputSubmit();
    } else {
      // Ensure input shows current XP value even if no changes were made
      setInputValue(character.xp.toString());
    }
  };

  const handleContextMenu = (event: React.MouseEvent<HTMLInputElement>) => {
    event.preventDefault(); // Prevent context menu from appearing
  };

  const handleLevelUp = () => {
    setIsLevelUpModalOpen(true);
  };

  const handleLevelUpComplete = async (updatedCharacter: Character) => {
    try {
      // Call the character change callback to update the parent component
      // This should handle both local state update and Firebase save via useFirebaseSheet
      if (onCharacterChange) {
        onCharacterChange(updatedCharacter);
      }

      // DON'T call onChange for level ups - it would overwrite the full character update
      // onChange is only for XP-only changes, not full character updates
    } catch (error) {
      console.error('Failed to update character after level up:', error);
    } finally {
      setIsLevelUpModalOpen(false);
    }
  };

  return (
    <>
      <div role="group" aria-labelledby={labelId} {...containerProps}>
        {/* Screen reader accessible label */}
        <div id={labelId} className="sr-only">
          Experience Points Tracker
        </div>

        <div className="joined-row">
          <div role="presentation" onContextMenu={handleContextMenu}>
            <Field
              id={inputId}
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              onKeyDown={handleInputKeyDown}
              onFocus={handleInputFocus}
              onBlur={handleInputBlur}
              aria-label="Experience Points"
              aria-describedby={buttonId}
              className="joined-input xp-input"
            />
          </div>
          <Button
            variant="primary"
            size="md"
            id={buttonId}
            onPress={handleLevelUp}
            disabled={!isLevelUpEnabled}
            aria-label="Level up character"
            aria-describedby={inputId}
            className="joined-button"
          >
            Level Up
          </Button>
        </div>

        {refused && (
          <div role="alert" className="xp-note">
            Type a number, +number or -number.
          </div>
        )}

        {bonusPercent > 0 && (
          <div className="xp-note">
            Your +{bonusPercent}% experience bonus is added to each +N you type. To enter XP exactly, type the new total.
          </div>
        )}

        {/* Helper text for XP to next level (only for standard classes) */}
        {xpToNextLevel !== null && (
          <div className="xp-note">
            {xpToNextLevel > 0
              ? `${xpToNextLevel.toLocaleString()} XP needed to reach level ${character.level + 1}`
              : `Ready to level up to ${character.level + 1}!`}
          </div>
        )}
      </div>

      <LevelUpModal
        isOpen={isLevelUpModalOpen}
        onClose={() => setIsLevelUpModalOpen(false)}
        character={character}
        classes={classes}
        onLevelUp={handleLevelUpComplete}
      />
    </>
  );
};

export default ExperienceTracker;
