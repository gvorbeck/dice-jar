import { CLEAR } from '@/components/ui/core/primitives/ClearIcon';
import { Button, Field } from '@dice-jar/browser';
import { memo, useState, useCallback } from 'react';

import { SectionWrapper } from '@/components/ui/core/layout';
import type { GamePlayer } from '@/types';
import './AddChar.css';

// Enhanced error messages for better user experience
const ERROR_MESSAGES = {
  EMPTY_URL: 'Please enter a character URL',
  INVALID_FORMAT: 'Invalid character URL. Expected format: http://codex.quest/u/{userId}/c/{characterId}',
  DUPLICATE_CHARACTER: 'This character is already added to the game',
  NETWORK_ERROR: 'Failed to add character. Please check your connection and try again.',
  GENERIC_ERROR: 'Failed to add character. Please try again.',
} as const;

interface AddCharProps {
  onAddPlayer: (player: GamePlayer) => void;
  className?: string;
  disabled?: boolean;
  existingPlayers?: GamePlayer[]; // Add support for duplicate detection
}

export const AddChar = memo(({ onAddPlayer, className = '', disabled = false, existingPlayers = [] }: AddCharProps) => {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  // Check if character is already in the game
  const isCharacterDuplicate = useCallback(
    (userId: string, characterId: string): boolean => {
      return existingPlayers.some((player) => player.user === userId && player.character === characterId);
    },
    [existingPlayers],
  );

  // Parse codex.quest character URL to extract userId and characterId
  const parseCharacterUrl = useCallback((url: string): { userId: string; characterId: string } | null => {
    try {
      // More flexible pattern to handle trailing slashes, query params, fragments, etc.
      // Expected format: http://codex.quest/u/{userId}/c/{characterId}
      // or https://codex.quest/u/{userId}/c/{characterId}
      const urlPattern = /^https?:\/\/codex\.quest\/u\/([^/?#]+)\/c\/([^/?#]+)(?:[/?#].*)?$/;
      const normalizedUrl = url.trim().replace(/\/+$/, ''); // Remove trailing slashes
      const match = normalizedUrl.match(urlPattern);

      if (match && match[1] && match[2]) {
        return {
          userId: decodeURIComponent(match[1]), // Handle encoded characters
          characterId: decodeURIComponent(match[2]),
        };
      }

      return null;
    } catch {
      return null;
    }
  }, []);

  const handleAddCharacter = useCallback(async () => {
    if (!url.trim()) {
      setError(ERROR_MESSAGES.EMPTY_URL);
      return;
    }

    const parsed = parseCharacterUrl(url);
    if (!parsed) {
      setError(ERROR_MESSAGES.INVALID_FORMAT);
      return;
    }

    // Check for duplicate character
    if (isCharacterDuplicate(parsed.userId, parsed.characterId)) {
      setError(ERROR_MESSAGES.DUPLICATE_CHARACTER);
      return;
    }

    setError('');

    // Create a GamePlayer object with the parsed IDs
    const newPlayer: GamePlayer = {
      user: parsed.userId,
      character: parsed.characterId,
    };

    // Call the parent handler to add the player
    onAddPlayer(newPlayer);

    // Clear the input on success
    setUrl('');
  }, [url, parseCharacterUrl, onAddPlayer, isCharacterDuplicate]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter' && !disabled) {
        event.preventDefault();
        handleAddCharacter();
      }
    },
    [handleAddCharacter, disabled],
  );

  return (
    <SectionWrapper title="Add Character" className={className} collapsible={true} collapsibleKey="add-character">
      <div className="add-char">
        {/* Horizontal layout for input and button */}
        <div className="add-char__row">
          <div>
            <Field
              type="url"
              value={url}
              onChange={setUrl}
              onKeyDown={handleKeyDown}
              placeholder="Enter character URL (e.g., http://codex.quest/u/.../c/...)"
              disabled={disabled}
              error={!!error}
              aria-label="Character URL"
              {...(error && { 'aria-describedby': 'add-char__error' })}
              clearable={CLEAR}
            />
          </div>

          <Button onPress={handleAddCharacter} disabled={disabled || !url.trim()} variant="primary" size="md">
            Add Character
          </Button>
        </div>

        {/* Error message below the input/button row */}
        {error && (
          <div id="add-char__error" className="add-char__error" role="alert">
            {error}
          </div>
        )}
      </div>
    </SectionWrapper>
  );
});

AddChar.displayName = 'AddChar';
