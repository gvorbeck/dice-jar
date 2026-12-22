import { Group } from 'react-aria-components';
import { CLEAR } from '@/components/ui/core/primitives/ClearIcon';
import { Button, Field } from '@dice-jar/browser';
import { useReturnFocus } from '@/hooks/ui/useReturnFocus';
import { forwardRef, useState, useRef, useEffect } from 'react';
import type { HTMLAttributes } from 'react';
import type { Character } from '@/types';
import { AvatarChangeModal, SettingsModal } from '@/components/modals';

import { Details } from '@/components/ui/composite';
import { Icon, Image, Typography } from '@/components/ui/core/display';
import { cn } from '@dice-jar/cn';
import { characterNameSchema, getClassName, getInitials, isCustomRace, getRaceById } from '@/utils';
import { validate } from '@/validation';

import './Hero.css';

type HeroSize = 'sm' | 'md' | 'lg';

interface HeroProps extends HTMLAttributes<HTMLDivElement> {
  character: Character;
  size?: HeroSize;
  editable?: boolean;
  onCharacterChange?: (character: Character) => void;
}

// Helper functions moved outside component for better performance
const getRaceDisplayName = (character: Character): string => {
  if (!character.race) return 'Unknown';

  if (isCustomRace(character.race)) {
    return character.race;
  }

  const race = getRaceById(character.race);
  return race?.name || character.race;
};

const getClassDisplayNames = (character: Character): string => {
  if (!character.class) return 'Unknown';
  return getClassName(character, character.class);
};

const getCharacterDetails = (character: Character) => [
  {
    label: 'Race',
    children: <span>{getRaceDisplayName(character)}</span>,
  },
  {
    label: 'Class',
    children: <span>{getClassDisplayNames(character)}</span>,
  },
  {
    label: 'Level',
    children: <span>{character.level}</span>,
  },
];

const Hero = forwardRef<HTMLDivElement, HeroProps>(
  ({ character, size = 'md', className, editable = false, onCharacterChange, ...props }, ref) => {
    const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
    const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
    const [isEditingName, setIsEditingName] = useState(false);
    const [nameValue, setNameValue] = useState(character.name);
    const [prevCharacterName, setPrevCharacterName] = useState(character.name);
    const nameInputRef = useRef<HTMLInputElement>(null);
    const { buttonRef: nameButtonRef, returnFocus } = useReturnFocus(isEditingName);

    const isEditable = editable && onCharacterChange;

    // Sync local name value when character prop changes during render
    if (character.name !== prevCharacterName) {
      setPrevCharacterName(character.name);
      setNameValue(character.name);
    }

    // Focus input when entering edit mode
    useEffect(() => {
      if (isEditingName && nameInputRef.current) {
        nameInputRef.current.focus();
        nameInputRef.current.select();
      }
    }, [isEditingName]);

    const handleNameClick = () => {
      if (isEditable && !isEditingName) {
        setNameValue(character.name);
        setIsEditingName(true);
      }
    };

    const handleNameChange = (newName: string) => {
      setNameValue(newName);
    };

    const nameError = validate(nameValue, characterNameSchema).errors[0];

    const handleNameSubmit = () => {
      // A refused name is dropped, and the old one stays.
      if (!nameError && nameValue.trim() !== character.name && onCharacterChange) {
        onCharacterChange({
          ...character,
          name: nameValue.trim(),
        });
      }
      setIsEditingName(false);
    };

    const handleNameCancel = () => {
      setNameValue(character.name);
      setIsEditingName(false);
    };

    // The clear button is part of the field, so focus on it is not a blur.
    const handleRenameBlur = (e: React.FocusEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget)) handleNameSubmit();
    };

    // The input cancels on Escape itself. This is for the clear button beside it.
    const handleRenameKeyDown = (e: React.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.nativeEvent.isComposing) return;
      returnFocus();
      handleNameCancel();
    };

    const handleNameKeyDown = (e: React.KeyboardEvent) => {
      // Enter and Escape also end an input method composition, as for Japanese text.
      if (e.nativeEvent.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        returnFocus();
        handleNameSubmit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        returnFocus();
        handleNameCancel();
      }
    };

    // Determine Field size based on Hero size
    let textInputSize: HeroSize = 'md';
    if (size === 'sm') {
      textInputSize = 'sm';
    } else if (size === 'lg') {
      textInputSize = 'lg';
    }

    const cx = cn('hero-card', className);
    return (
      <>
        <header ref={ref} className={cx} data-size={size} aria-labelledby="hero-character-name" {...props}>
          {/* The gear covers the end of the rename field, and its clear button */}
          {isEditable && !isEditingName && (
            <Button
              variant="ghost"
              size="sm"
              onPress={() => setIsSettingsModalOpen(true)}
              className="hero-card__settings"
              aria-label="Open character settings"
              title="Settings"
              icon={<Icon name="settings" size="md" />}
            />
          )}

          {/* Mobile: Stack vertically, Desktop: Horizontal layout */}
          <div className="hero-card__layout">
            {/* Avatar with edit functionality */}
            <div className="avatar-edit">
              <div className="hero-card__avatar" aria-hidden="true">
                {character.avatar ? (
                  <Image variant="standard" src={character.avatar} alt="" fallback={getInitials(character.name)} />
                ) : (
                  <div className="hero-card__initials" aria-hidden="true">
                    {getInitials(character.name)}
                  </div>
                )}
              </div>

              {isEditable && (
                <Button
                  size="md"
                  variant="ghost"
                  className="avatar-overlay"
                  onPress={() => setIsAvatarModalOpen(true)}
                  aria-label="Change avatar"
                  icon={<Icon name="edit" size="lg" />}
                />
              )}
            </div>

            {/* Character Info */}
            <div className="hero-card__info">
              {isEditingName ? (
                <Group className="hero-card__rename" onBlur={handleRenameBlur} onKeyDown={handleRenameKeyDown}>
                  <Field
                    inputRef={nameInputRef}
                    value={nameValue}
                    onChange={handleNameChange}
                    onKeyDown={handleNameKeyDown}
                    data-size={textInputSize}
                    error={nameError}
                    aria-label="Edit character name"
                    clearable={CLEAR}
                  />
                  <div className="hero-card__rename-hint">
                    <span>Press Enter to save, Escape to cancel</span>
                  </div>
                </Group>
              ) : (
                <div className="hero-card__name-row">
                  {isEditable ? (
                    <>
                      <Typography as="h1" variant="h1" color="primary" weight="bold" id="hero-character-name">
                        <button
                          ref={nameButtonRef}
                          type="button"
                          onClick={handleNameClick}
                          className="hero-card__name-button"
                          data-editable
                          aria-describedby="hero-character-name-hint"
                        >
                          {character.name}
                        </button>
                      </Typography>
                      <span id="hero-character-name-hint" className="sr-only">
                        Edit character name
                      </span>
                    </>
                  ) : (
                    <Typography as="h1" variant="h1" color="primary" weight="bold" id="hero-character-name" className="hero-card__name">
                      {character.name}
                    </Typography>
                  )}

                  {isEditable && (
                    <div className="hero-card__edit-icon">
                      <Icon name="edit" size="md" aria-hidden={true} />
                    </div>
                  )}
                </div>
              )}

              {/* Character Details */}
              <div className="hero-card__details">
                <div className="hero-card__details-narrow">
                  <Details layout="vertical" items={getCharacterDetails(character)} />
                </div>
                <div className="hero-card__details-wide">
                  <Details layout="horizontal" items={getCharacterDetails(character)} />
                </div>
              </div>
            </div>
          </div>
        </header>

        {isEditable && (
          <>
            <AvatarChangeModal
              isOpen={isAvatarModalOpen}
              onClose={() => setIsAvatarModalOpen(false)}
              character={character}
              onCharacterChange={onCharacterChange}
            />
            <SettingsModal
              isOpen={isSettingsModalOpen}
              onClose={() => setIsSettingsModalOpen(false)}
              character={character}
              onCharacterChange={onCharacterChange}
            />
          </>
        )}
      </>
    );
  },
);

Hero.displayName = 'Hero';

export default Hero;
