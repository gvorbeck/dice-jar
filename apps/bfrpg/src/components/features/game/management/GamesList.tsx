import { ConfirmDialog } from '@dice-jar/browser';
import { ItemGrid } from '@/components/ui/composite/ItemGrid';
import { GameCard } from './GameCard';
import { useEnhancedGames } from '@/hooks/queries/useEnhancedQueries';
import { useGameMutations } from '@/hooks/mutations/useEnhancedMutations';
import { useAuth, useInitialLoadingState } from '@/hooks';
import { useMemo, useState } from 'react';

export function GamesList() {
  const { data, isLoading, error } = useEnhancedGames();
  // Firestore lists by document ID, which is random; by name is stable.
  const games = useMemo(() => [...(data ?? [])].sort((a, b) => a.name.localeCompare(b.name)), [data]);

  const { user } = useAuth();
  const { deleteGame, isDeleting } = useGameMutations();
  const [deleteState, setDeleteState] = useState<{
    isOpen: boolean;
    game: { id: string; name: string } | null;
  }>({ isOpen: false, game: null });

  // Use custom hook for loading state management
  const loading = useInitialLoadingState(isLoading);

  const handleDeleteGame = (gameId: string, gameName: string) => {
    if (!user) return;
    setDeleteState({
      isOpen: true,
      game: { id: gameId, name: gameName },
    });
  };

  const handleConfirmDelete = () => {
    if (!user || !deleteState.game) return;

    void deleteGame({
      userId: user.uid,
      gameId: deleteState.game.id,
      gameName: deleteState.game.name,
    });

    setDeleteState({ isOpen: false, game: null });
  };

  const handleCloseDeleteModal = () => {
    if (isDeleting) return; // Prevent closing while deleting
    setDeleteState({ isOpen: false, game: null });
  };

  return (
    <>
      <ItemGrid
        items={games}
        loading={loading}
        error={error?.message || null}
        emptyState={{
          icon: 'plus',
          title: 'No Games Yet',
          description: 'Ready to start your campaign? Create your first game to get started!',
          action: {
            label: 'Create Your First Game',
            href: '/new-game',
          },
        }}
        header={{
          title: 'Your Games',
          icon: 'dice',
          count: games.length,
        }}
        renderItem={(game) => (
          <GameCard
            key={game.id}
            game={game}
            user={user}
            onDelete={handleDeleteGame}
            isDeleting={isDeleting && deleteState.game?.id === game.id}
          />
        )}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        open={deleteState.isOpen}
        title="Delete this game?"
        confirm="Delete"
        typed="DELETE"
        onConfirm={handleConfirmDelete}
        onClose={handleCloseDeleteModal}
      >
        {deleteState.game?.name} and all its campaigns, player data and battle records will be lost. This cannot be undone.
      </ConfirmDialog>
    </>
  );
}
