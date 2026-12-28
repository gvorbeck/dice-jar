import { useState, useCallback, useMemo, memo, type MutableRefObject } from 'react';
import { useUndoToast, Button, EmptyState } from '@dice-jar/browser';
import { Text, Icon } from '@/ui';
import { MAJOR_ARCANA } from '@/rules/arcana/major';
import { newMajorEntry, toggleConsequence, withMarks } from '@/lib/majorArcana';
import type { MajorArcanum, ArcanaMajorEntry, Creature, CharacterData } from '@/model';
import { MajorArcanaCard } from './MajorArcanaCard';
import { AddArcanaModal } from './AddArcanaModal';

interface MajorArcanaCardRowProps {
  entry: ArcanaMajorEntry;
  arcanum: MajorArcanum;
  onMarksChange: (id: string, value: number) => void;
  onMysteryMoveToggle: (id: string, moveId: string, checked: boolean) => void;
  onConsequenceToggle: (id: string, consequenceId: string, checked: boolean) => void;
  onConsequenceTableChoice: (id: string, consequenceId: string, rowId: string) => void;
  onTrackerChange: (id: string, moveId: string, value: number) => void;
  onFollowerHpChange: (id: string, moveId: string, index: number, value: number) => void;
  onBodyCheckChange: (id: string, ownerId: string, itemId: string, checked: boolean) => void;
  onBodyInputChange: (id: string, ownerId: string, itemId: string, value: string) => void;
  onMysteryCreatureSave: (id: string, creature: Creature) => void;
  onRemove: (id: string) => void;
}

const MajorArcanaCardRow = memo(
  ({
    entry,
    arcanum,
    onMarksChange,
    onMysteryMoveToggle,
    onConsequenceToggle,
    onConsequenceTableChoice,
    onTrackerChange,
    onFollowerHpChange,
    onBodyCheckChange,
    onBodyInputChange,
    onMysteryCreatureSave,
    onRemove,
  }: MajorArcanaCardRowProps) => {
    const handleMarks = useCallback((value: number) => onMarksChange(entry.id, value), [entry.id, onMarksChange]);
    const handleMysteryMove = useCallback(
      (moveId: string, checked: boolean) => onMysteryMoveToggle(entry.id, moveId, checked),
      [entry.id, onMysteryMoveToggle],
    );
    const handleConsequence = useCallback(
      (consequenceId: string, checked: boolean) => onConsequenceToggle(entry.id, consequenceId, checked),
      [entry.id, onConsequenceToggle],
    );
    const handleConsequenceTable = useCallback(
      (consequenceId: string, rowId: string) => onConsequenceTableChoice(entry.id, consequenceId, rowId),
      [entry.id, onConsequenceTableChoice],
    );
    const handleTracker = useCallback(
      (moveId: string, value: number) => onTrackerChange(entry.id, moveId, value),
      [entry.id, onTrackerChange],
    );
    const handleFollowerHp = useCallback(
      (moveId: string, index: number, value: number) => onFollowerHpChange(entry.id, moveId, index, value),
      [entry.id, onFollowerHpChange],
    );
    const handleBodyCheck = useCallback(
      (ownerId: string, itemId: string, checked: boolean) => onBodyCheckChange(entry.id, ownerId, itemId, checked),
      [entry.id, onBodyCheckChange],
    );
    const handleBodyInput = useCallback(
      (ownerId: string, itemId: string, value: string) => onBodyInputChange(entry.id, ownerId, itemId, value),
      [entry.id, onBodyInputChange],
    );
    const handleMysteryCreature = useCallback(
      (creature: Creature) => onMysteryCreatureSave(entry.id, creature),
      [entry.id, onMysteryCreatureSave],
    );
    const handleRemove = useCallback(() => onRemove(entry.id), [entry.id, onRemove]);
    return (
      <MajorArcanaCard
        arcanum={arcanum}
        entry={entry}
        onMarksChange={handleMarks}
        onMysteryMoveToggle={handleMysteryMove}
        onConsequenceToggle={handleConsequence}
        onConsequenceTableChoice={handleConsequenceTable}
        onTrackerChange={handleTracker}
        onFollowerHpChange={handleFollowerHp}
        onBodyCheckChange={handleBodyCheck}
        onBodyInputChange={handleBodyInput}
        onMysteryCreatureSave={handleMysteryCreature}
        onRemove={handleRemove}
      />
    );
  },
);

interface MajorArcanaPanelProps {
  arcanaMajor: ArcanaMajorEntry[];
  arcanaMajorRef: MutableRefObject<ArcanaMajorEntry[]>;
  saveMajor: (next: ArcanaMajorEntry[], removedId?: string) => void;
  // Custom arcana shown under this panel; any of them means the list is not empty.
  customCount: number;
  // Writer for the absolute field patch a consequence action produces (debility flags). Armor/HP go
  // through adjustCharacterStats instead, since those are additive.
  saveCharacterData: (patch: Partial<CharacterData>) => Promise<void>;
  // Transactional Armor/HP adjuster: applies a consequence's signed delta against the freshly-read doc.
  adjustCharacterStats: (deltas: Partial<Record<'statArmor' | 'statHp', number>>) => Promise<void>;
}

export const MajorArcanaPanel = ({
  arcanaMajor,
  arcanaMajorRef,
  saveMajor,
  customCount,
  saveCharacterData,
  adjustCharacterStats,
}: MajorArcanaPanelProps) => {
  const [majorModalOpen, setMajorModalOpen] = useState(false);

  const existingMajorIds = useMemo(() => arcanaMajor.map((a) => a.id), [arcanaMajor]);

  const handleAddMajor = useCallback(
    (arcanum: MajorArcanum) => {
      saveMajor([...arcanaMajorRef.current, newMajorEntry(arcanum.id)]);
      setMajorModalOpen(false);
    },
    [saveMajor, arcanaMajorRef],
  );

  const undoToast = useUndoToast();
  const handleRemoveMajor = useCallback(
    (id: string) => {
      const removed = arcanaMajorRef.current.find((a) => a.id === id);
      saveMajor(
        arcanaMajorRef.current.filter((a) => a.id !== id),
        id,
      );
      // Saved without the removed id, so the merge accepts the card again; it comes back last, not in its old place.
      if (removed)
        undoToast(`Removed ${MAJOR_ARCANA.find((a) => a.id === id)?.name ?? 'arcanum'}`, () => {
          if (!arcanaMajorRef.current.some((a) => a.id === id)) saveMajor([...arcanaMajorRef.current, removed]);
        });
    },
    [saveMajor, arcanaMajorRef, undoToast],
  );

  const handleMajorMarksChange = useCallback(
    (id: string, value: number) => {
      saveMajor(arcanaMajorRef.current.map((a) => (a.id === id ? withMarks(a, value) : a)));
    },
    [saveMajor, arcanaMajorRef],
  );

  const handleMysteryMoveToggle = useCallback(
    (id: string, moveId: string, checked: boolean) => {
      saveMajor(
        arcanaMajorRef.current.map((a) =>
          a.id === id ? { ...a, mysteryMovesChecked: { ...a.mysteryMovesChecked, [moveId]: checked } } : a,
        ),
      );
    },
    [saveMajor, arcanaMajorRef],
  );

  const handleConsequenceToggle = useCallback(
    (id: string, consequenceId: string, checked: boolean) => {
      const current = arcanaMajorRef.current.find((a) => a.id === id);
      if (!current) return;
      const { entry, effects } = toggleConsequence(current, consequenceId, checked);
      saveMajor(arcanaMajorRef.current.map((a) => (a.id === id ? entry : a)));
      // Persist the character-side effects. Failures already surface a toast via reportSave, so swallow
      // the rejection here to avoid an unhandled promise — the box stays as the player left it.
      if (effects && Object.keys(effects.dataPatch).length > 0) {
        saveCharacterData(effects.dataPatch).catch(() => {});
      }
      if (effects?.statDeltas.statArmor || effects?.statDeltas.statHp) {
        adjustCharacterStats(effects.statDeltas).catch(() => {});
      }
    },
    [saveMajor, arcanaMajorRef, saveCharacterData, adjustCharacterStats],
  );

  const handleConsequenceTableChoice = useCallback(
    (id: string, consequenceId: string, rowId: string) => {
      saveMajor(
        arcanaMajorRef.current.map((a) =>
          a.id === id
            ? {
                ...a,
                consequenceTableChoice: {
                  ...a.consequenceTableChoice,
                  [consequenceId]: rowId,
                },
              }
            : a,
        ),
      );
    },
    [saveMajor, arcanaMajorRef],
  );

  const handleMajorTrackerChange = useCallback(
    (id: string, moveId: string, value: number) => {
      saveMajor(arcanaMajorRef.current.map((a) => (a.id === id ? { ...a, trackerValues: { ...a.trackerValues, [moveId]: value } } : a)));
    },
    [saveMajor, arcanaMajorRef],
  );

  const handleMajorFollowerHpChange = useCallback(
    (id: string, moveId: string, index: number, value: number) => {
      saveMajor(
        arcanaMajorRef.current.map((a) => {
          if (a.id !== id) return a;
          const existing = a.followerHp?.[moveId] ?? [];
          const updated = [...existing];
          updated[index] = value;
          return { ...a, followerHp: { ...a.followerHp, [moveId]: updated } };
        }),
      );
    },
    [saveMajor, arcanaMajorRef],
  );

  const handleMajorBodyCheckChange = useCallback(
    (id: string, ownerId: string, itemId: string, checked: boolean) => {
      saveMajor(
        arcanaMajorRef.current.map((a) =>
          a.id === id
            ? {
                ...a,
                bodyChecks: {
                  ...a.bodyChecks,
                  [ownerId]: { ...a.bodyChecks?.[ownerId], [itemId]: checked },
                },
              }
            : a,
        ),
      );
    },
    [saveMajor, arcanaMajorRef],
  );

  const handleMajorBodyInputChange = useCallback(
    (id: string, ownerId: string, itemId: string, value: string) => {
      saveMajor(
        arcanaMajorRef.current.map((a) =>
          a.id === id
            ? {
                ...a,
                bodyInputs: {
                  ...a.bodyInputs,
                  [ownerId]: { ...a.bodyInputs?.[ownerId], [itemId]: value },
                },
              }
            : a,
        ),
      );
    },
    [saveMajor, arcanaMajorRef],
  );

  const handleMysteryCreatureSave = useCallback(
    (id: string, creature: Creature) => {
      saveMajor(arcanaMajorRef.current.map((a) => (a.id === id ? { ...a, mysteryCreature: creature } : a)));
    },
    [saveMajor, arcanaMajorRef],
  );

  const handleOpenMajorModal = useCallback(() => setMajorModalOpen(true), []);
  const handleCloseMajorModal = useCallback(() => setMajorModalOpen(false), []);

  return (
    <>
      <div className="col gap-4">
        <div className="row gap-2">
          <Button variant="secondary" size="sm" icon={<Icon name="plus" size="small" />} onPress={handleOpenMajorModal}>
            Add Major Arcanum
          </Button>
        </div>

        {arcanaMajor.length === 0 && customCount === 0 ? (
          <EmptyState className="arcana-panel-empty">
            <Text color="muted">No major arcana yet. Add one when your character is assigned their arcanum.</Text>
          </EmptyState>
        ) : (
          <div className="col gap-3">
            {arcanaMajor.map((entry) => {
              const arcanum = MAJOR_ARCANA.find((a) => a.id === entry.id);
              if (!arcanum) return null;
              return (
                <MajorArcanaCardRow
                  key={entry.id}
                  entry={entry}
                  arcanum={arcanum}
                  onMarksChange={handleMajorMarksChange}
                  onMysteryMoveToggle={handleMysteryMoveToggle}
                  onConsequenceToggle={handleConsequenceToggle}
                  onConsequenceTableChoice={handleConsequenceTableChoice}
                  onTrackerChange={handleMajorTrackerChange}
                  onFollowerHpChange={handleMajorFollowerHpChange}
                  onBodyCheckChange={handleMajorBodyCheckChange}
                  onBodyInputChange={handleMajorBodyInputChange}
                  onMysteryCreatureSave={handleMysteryCreatureSave}
                  onRemove={handleRemoveMajor}
                />
              );
            })}
          </div>
        )}
      </div>

      <AddArcanaModal
        key={majorModalOpen ? 'major-open' : 'major-closed'}
        open={majorModalOpen}
        onClose={handleCloseMajorModal}
        onAdd={handleAddMajor}
        items={MAJOR_ARCANA}
        existingIds={existingMajorIds}
        title="Add Major Arcanum"
        noun="major arcana"
        placeholder="e.g. staff, cloak, sword…"
      />
    </>
  );
};
