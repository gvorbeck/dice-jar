import { useState, useCallback } from 'react';
import { useUndoToast, Button } from '@dice-jar/browser';
import { Text } from '@/ui';
import { useOptimisticField } from '@/lib/useOptimisticField';
import { changedById } from '@/lib/gameMutations';
import { generateId } from '@/lib/id';
import type { SteadingData, SteadingPlace } from '@/model';
import type { PlaceFormState } from './placeData';
import { PlaceModal } from './PlaceModal';
import { PlaceRow } from './PlaceRow';

const placeToForm = (place: SteadingPlace): PlaceFormState => ({ name: place.name, tags: place.tags ?? [], notes: place.notes ?? '' });

interface SteadingPlacesProps {
  places: SteadingPlace[];
  // False while the steading has no saved `places` and `places` is the seeded list: the first save then sends every place.
  stored: boolean;
  onSave: (patch: Partial<SteadingData>) => Promise<void>;
}

export const SteadingPlaces = ({ places, stored, onSave }: SteadingPlacesProps) => {
  const [addOpen, setAddOpen] = useState(false);
  const [editPlace, setEditPlace] = useState<SteadingPlace | null>(null);
  const {
    value: localPlaces,
    ref: localPlacesRef,
    save: savePlaces,
  } = useOptimisticField<SteadingPlace[], [removedId?: string, restoredId?: string]>(places, (next, removedId, restoredId): Promise<void> =>
    onSave({
      // A restored place is always sent: a late snapshot can show it here while the server has it removed.
      // shortcut: the first save sends every place, so a tab that has not yet seen another device's removal brings the place back, upgrade: only if that shows up in practice.
      places: stored
        ? changedById(
            localPlacesRef.current.filter((p) => p.id !== restoredId),
            next,
          )
        : next,
      ...(removedId ? { removedPlaceIds: [removedId] } : {}),
    }),
  );

  const openAdd = useCallback(() => setAddOpen(true), []);
  const closeAdd = useCallback(() => setAddOpen(false), []);
  const closeEdit = useCallback(() => setEditPlace(null), []);

  const handleAdd = useCallback(
    (form: PlaceFormState) => {
      const place = { id: generateId(), ...form };
      savePlaces((current) => [...current, place]);
    },
    [savePlaces],
  );

  const handleSaveEdit = useCallback(
    (form: PlaceFormState) => {
      if (!editPlace) return;
      savePlaces((current) => current.map((p) => (p.id === editPlace.id ? { ...editPlace, ...form } : p)));
    },
    [savePlaces, editPlace],
  );

  const undoToast = useUndoToast();
  const handleRemove = useCallback(
    (id: string) => {
      const removed = localPlaces.find((p) => p.id === id);
      savePlaces((current) => current.filter((p) => p.id !== id), id);
      // Saved without the removed id, so the merge accepts the place again.
      if (removed)
        undoToast(`Removed ${removed.name}`, () =>
          savePlaces((current) => [...current.filter((p) => p.id !== removed.id), removed], undefined, removed.id),
        );
    },
    [localPlaces, savePlaces, undoToast],
  );

  return (
    <div className="col gap-3">
      <div className="steading-places-add-row">
        <Text size="xs" color="muted">
          Key locations on the village map. Add PC homes and notable NPC homes as established in play.
        </Text>
        <Button variant="secondary" size="sm" onPress={openAdd}>
          Add place
        </Button>
      </div>

      {localPlaces.length > 0 && (
        <div className="col gap-2" role="list" aria-label="Places of interest list">
          {localPlaces.map((place) => (
            <PlaceRow key={place.id} place={place} onEdit={setEditPlace} onRemove={handleRemove} />
          ))}
        </div>
      )}

      <PlaceModal key={addOpen ? 'add-open' : 'add-closed'} open={addOpen} onClose={closeAdd} onSave={handleAdd} title="Add place" />
      <PlaceModal
        key={editPlace?.id ?? 'edit'}
        open={editPlace !== null}
        onClose={closeEdit}
        onSave={handleSaveEdit}
        initial={editPlace ? placeToForm(editPlace) : undefined}
        title="Edit place"
      />
    </div>
  );
};
