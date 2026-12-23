import { Button, ConfirmDialog } from '@dice-jar/browser';
import { ItemGrid } from '@/components/ui/composite/ItemGrid';
import { CharacterCard } from './CharacterCard';
import ImportCharacterModal from './ImportCharacterModal';
import ExportCharacterModal from './ExportCharacterModal';
import { useAuth, useInitialLoadingState } from '@/hooks';
import { useEnhancedCharacters } from '@/hooks/queries/useEnhancedQueries';
import { useCharacterMutations } from '@/hooks/mutations/useEnhancedMutations';
import { useState, useMemo } from 'react';
import { Select } from '@dice-jar/browser';
import { Icon } from '@/components/ui/core/display/Icon';
import type { CharacterListItem } from '@/services';
import './CharactersList.css';

type SortOption = 'name' | 'level' | 'class' | 'race';

const DEFAULT_SORT: SortOption = 'name';

const sortOptions: { value: SortOption; label: string }[] = [
  { value: 'name', label: 'Name' },
  { value: 'level', label: 'Level' },
  { value: 'class', label: 'Class' },
  { value: 'race', label: 'Race' },
];

function sortCharacters(characters: CharacterListItem[], sortBy: SortOption): CharacterListItem[] {
  return [...characters].sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return (a.name || '').localeCompare(b.name || '');
      case 'level':
        return (b.level ?? 0) - (a.level ?? 0);
      case 'class':
        return (a.class || '').localeCompare(b.class || '');
      case 'race':
        return (a.race || '').localeCompare(b.race || '');
      default:
        return 0;
    }
  });
}

export function CharactersList() {
  const { data: characters = [], isLoading, error } = useEnhancedCharacters();

  const { user } = useAuth();
  const { deleteCharacter, isDeleting } = useCharacterMutations();
  const [sortBy, setSortBy] = useState<SortOption>(DEFAULT_SORT);
  const [deleteState, setDeleteState] = useState<{
    isOpen: boolean;
    character: { id: string; name: string } | null;
  }>({ isOpen: false, character: null });
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Use custom hook for loading state management
  const loading = useInitialLoadingState(isLoading);

  const sortedCharacters = useMemo(() => sortCharacters(characters, sortBy), [characters, sortBy]);

  const handleDeleteCharacter = (characterId: string, characterName: string) => {
    if (!user) return;
    setDeleteState({
      isOpen: true,
      character: { id: characterId, name: characterName },
    });
  };

  const handleConfirmDelete = () => {
    if (!user || !deleteState.character) return;

    void deleteCharacter({
      userId: user.uid,
      characterId: deleteState.character.id,
      characterName: deleteState.character.name,
    });

    setDeleteState({ isOpen: false, character: null });
  };

  const handleCloseDeleteModal = () => {
    if (isDeleting) return; // Prevent closing while deleting
    setDeleteState({ isOpen: false, character: null });
  };

  return (
    <>
      <div className="chars-bar">
        {characters.length > 1 && (
          <div className="chars-sort">
            <Select visible label="Sort by" options={sortOptions} value={sortBy} onChange={(value) => setSortBy(value as SortOption)} />
          </div>
        )}
        <div className="chars-tools">
          <Button variant="secondary" size="sm" icon={<Icon name="upload" size="sm" />} onPress={() => setImportModalOpen(true)}>
            Import
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<Icon name="clipboard" size="sm" />}
            onPress={() => setExportModalOpen(true)}
            disabled={characters.length === 0}
          >
            Export
          </Button>
        </div>
      </div>
      <ItemGrid
        items={sortedCharacters}
        loading={loading}
        error={error instanceof Error ? error.message : null}
        emptyState={{
          icon: 'plus',
          title: 'No Characters Yet',
          description: 'Ready to start your adventure? Create your first character to get started!',
          action: {
            label: 'Create Your First Character',
            href: '/new-character?new=true',
          },
        }}
        header={{
          title: 'Your Characters',
          icon: 'shield',
          count: sortedCharacters.length,
        }}
        renderItem={(character) => (
          <CharacterCard
            character={character}
            user={user}
            onDelete={handleDeleteCharacter}
            isDeleting={isDeleting && deleteState.character?.id === character.id}
          />
        )}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        open={deleteState.isOpen}
        title="Delete this character?"
        confirm="Delete"
        typed="DELETE"
        onConfirm={handleConfirmDelete}
        onClose={handleCloseDeleteModal}
      >
        {deleteState.character?.name} and all their adventures, equipment and memories will be lost. This cannot be undone.
      </ConfirmDialog>

      {/* Import Character Modal */}
      <ImportCharacterModal isOpen={importModalOpen} onClose={() => setImportModalOpen(false)} userId={user?.uid || ''} />

      {/* Export Character Modal */}
      <ExportCharacterModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        characters={sortedCharacters}
        userId={user?.uid || ''}
      />
    </>
  );
}
