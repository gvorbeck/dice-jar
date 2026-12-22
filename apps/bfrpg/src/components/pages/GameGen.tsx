import { CLEAR } from '@/components/ui/core/primitives/ClearIcon';
import { useRun, useSiteTitle, Button, Field } from '@dice-jar/browser';
import { SITE } from '@/lib/site';
import { useState, useCallback } from 'react';
import { PageWrapper } from '@/components/ui/core/layout';
import { Card, Typography } from '@/components/ui';

import { Breadcrumb } from '@/components/ui/composite';
import { ErrorDisplay } from '@/components/ui/core/feedback';
import { useAuth } from '@/hooks';
import { useGameNavigation } from '@/hooks';
import { saveGame } from '@/services';
import './GameGen.css';

interface DraftGame {
  name: string;
  notes: string;
  combatants: never[];
  players: never[];
}

const emptyGame: DraftGame = {
  name: '',
  notes: '',
  combatants: [],
  players: [],
};

function GameGen() {
  useSiteTitle(SITE, 'New game');
  const { user } = useAuth();
  const { navigateToEntity, navigateHome } = useGameNavigation();
  const [game, setGame] = useState<DraftGame>(emptyGame);
  const { busy: isSaving, err, run } = useRun('Failed to create the game. Please try again.');

  const handleNameChange = useCallback((name: string) => {
    setGame((prev) => ({ ...prev, name }));
  }, []);

  const handleNotesChange = useCallback((notes: string) => {
    setGame((prev) => ({ ...prev, notes }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!user || !game.name.trim()) return;

    await run(async () => {
      const gameId = await saveGame(user.uid, {
        name: game.name,
        notes: game.notes,
        combatants: game.combatants,
        players: game.players,
      });
      navigateToEntity(user.uid, gameId); // also clears the draft
    });
  }, [user, game, navigateToEntity, run]);

  const handleCancel = useCallback(() => {
    // Clear any draft data and navigate to home
    navigateHome(true);
  }, [navigateHome]);

  const isValidGame = game.name.trim().length > 0;

  return (
    <PageWrapper>
      <div className="new-game">
        {/* Breadcrumb */}
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'New Game', href: '/new-game' },
          ]}
        />

        {/* Header */}
        <header className="new-game__head">
          <Typography variant="h1">Create New Game</Typography>
          <Typography variant="body" color="secondary">
            Set up a new Basic Fantasy RPG game session for your players.
          </Typography>
        </header>

        {/* Game Creation Form */}
        <Card variant="standard" className="new-game__form">
          <div>
            <Typography variant="h3" as="h2">
              Game Details
            </Typography>

            {/* Game Name */}
            <Field
              label="Game Name"
              required
              value={game.name}
              onChange={handleNameChange}
              placeholder="Enter your game name..."
              data-size="md"
              clearable={CLEAR}
            />

            {/* Game Notes */}
            <Field
              label="Notes (Optional)"
              value={game.notes}
              onChange={handleNotesChange}
              placeholder="Add any notes about your game session..."
              rows={4}
              data-size="md"
              area
            />
          </div>
        </Card>

        <ErrorDisplay error={err} />

        {/* Action Buttons */}
        <div className="new-game__actions">
          <Button variant="ghost" size="md" onPress={handleCancel} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            onPress={handleSave}
            disabled={!isValidGame || isSaving}
            loading={isSaving}
            loadingText="Creating Game..."
          >
            Create Game
          </Button>
        </div>
      </div>
    </PageWrapper>
  );
}

export default GameGen;
