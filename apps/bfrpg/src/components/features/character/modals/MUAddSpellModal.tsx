import { Button } from '@dice-jar/browser';
import { useState, useMemo, useEffect, useCallback } from 'react';
import { Modal } from '@/components/modals/base';
import { Typography } from '@/components/ui/core/display';
import { Select } from '@dice-jar/browser';
import { Callout, LoadingState } from '@/components/ui/core/feedback';
import { Icon } from '@/components/ui/core/display';
import SpellDetails from '@/components/domain/spells/SpellDetails';
import { allClasses } from '@/data';
import { loadAllSpells } from '@/services/dataLoader';
import type { Character, Spell } from '@/types';
import { getSpellSlots, getSpellLevel } from '@/utils';
import './MUAddSpellModal.css';

interface MUAddSpellModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  onSpellsAdd: (spells: Spell[]) => void;
}

export default function MUAddSpellModal({ isOpen, onClose, character, onSpellsAdd }: MUAddSpellModalProps) {
  const [selectedSpells, setSelectedSpells] = useState<Record<number, string>>({});
  const [spellsState, setSpellsState] = useState({
    allSpells: [] as Spell[],
    isLoadingSpells: false,
    loadError: null as string | null,
    hasAttemptedLoad: false,
  });

  const { allSpells, isLoadingSpells, loadError, hasAttemptedLoad } = spellsState;

  // Get character's spell slots to determine which spell levels they can learn
  const spellSlots = useMemo(() => getSpellSlots(character, allClasses), [character]);

  // Extracted spell loading function that can be called directly
  const loadSpells = useCallback(async () => {
    setSpellsState((prev) => ({
      ...prev,
      isLoadingSpells: true,
      loadError: null,
    }));
    try {
      const spells = await loadAllSpells();
      setSpellsState((prev) => ({ ...prev, allSpells: spells }));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to load spells';
      setSpellsState((prev) => ({
        ...prev,
        loadError: errorMessage,
        allSpells: [],
      }));
    } finally {
      setSpellsState((prev) => ({
        ...prev,
        isLoadingSpells: false,
        hasAttemptedLoad: true,
      }));
    }
  }, []);

  // Load spells when modal opens
  useEffect(() => {
    if (isOpen && !hasAttemptedLoad) {
      loadSpells();
    }
  }, [isOpen, hasAttemptedLoad, loadSpells]);

  // Filter spells that are available to magic-user type classes
  const availableSpellsByLevel = useMemo(() => {
    const spellsByLevel: Record<number, Spell[]> = {};

    // Return empty if spells are loading or there was a load error
    if (isLoadingSpells || loadError) {
      return spellsByLevel;
    }

    // Get all spells that magic-user classes can cast
    const magicUserSpells = allSpells.filter(
      (spell) =>
        spell.level['magic-user'] !== null ||
        spell.level.illusionist !== null ||
        spell.level.necromancer !== null ||
        spell.level.spellcrafter !== null,
    );

    // Group by spell level based on character's class
    magicUserSpells.forEach((spell) => {
      // Use getSpellLevel utility to get the spell level for the character's class
      const spellLevel = getSpellLevel(spell, character.class);

      if (spellLevel && spellLevel > 0 && spellSlots[spellLevel]) {
        if (!spellsByLevel[spellLevel]) {
          spellsByLevel[spellLevel] = [];
        }
        spellsByLevel[spellLevel]?.push(spell);
      }
    });

    return spellsByLevel;
  }, [character.class, spellSlots, allSpells, isLoadingSpells, loadError]);

  // Filter out spells the character already knows
  const filteredSpellsByLevel = useMemo(() => {
    const knownSpellNames = new Set((character.spells || []).map((spell) => spell.name));
    const filtered: Record<number, Spell[]> = {};

    Object.entries(availableSpellsByLevel).forEach(([level, spells]) => {
      filtered[parseInt(level)] = spells.filter((spell) => !knownSpellNames.has(spell.name));
    });

    return filtered;
  }, [availableSpellsByLevel, character.spells]);

  const handleSpellSelection = (level: number, spellName: string) => {
    setSelectedSpells((prev) => ({
      ...prev,
      [level]: spellName,
    }));
  };

  const handleAddSpells = () => {
    // One call with all of them: a save per spell starts each time from the same old list.
    onSpellsAdd(
      Object.entries(selectedSpells).flatMap(([level, spellName]) => {
        const spell = filteredSpellsByLevel[parseInt(level)]?.find((s) => s.name === spellName);
        return spell ? [spell] : [];
      }),
    );

    // Reset selections and close modal
    setSelectedSpells({});
    onClose();
  };

  const handleClose = () => {
    setSelectedSpells({});
    // Reset error state when modal closes
    setSpellsState((prev) => ({ ...prev, loadError: null }));
    onClose();
  };

  const hasSelections = Object.values(selectedSpells).some((spell) => spell !== '');
  const availableLevels = Object.keys(filteredSpellsByLevel)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Learn New Spells" size="lg">
      <div className="modal__stack">
        {/* Explanation Text */}
        <Callout variant="info" title="Learning Spells" icon={<Icon name="book" size="md" />} className="learn-note">
          <Typography variant="caption">
            Arcane spellcasters may learn spells by being taught by another arcane spellcaster, or by studying another spellcaster's
            spellbook. If being taught, a spell can be learned in a single day. Researching from a spellbook takes one day per spell level.
            In either case, the spell must be transcribed into the character's own spellbook, at a cost of 500 gp per spell level.
          </Typography>
        </Callout>

        {/* Spell Selection */}
        {isLoadingSpells ? (
          <LoadingState variant="inline" message="Loading available spells..." className="learn-loading" />
        ) : loadError ? (
          <div className="learn-state">
            <Callout variant="error" title="Failed to Load Spells" icon={<Icon name="exclamation-circle" size="md" />}>
              <Typography variant="body">{loadError}</Typography>
              <Button variant="secondary" size="sm" disabled={isLoadingSpells} onPress={() => loadSpells()}>
                Try Again
              </Button>
            </Callout>
          </div>
        ) : availableLevels.length > 0 ? (
          <div className="learn-levels">
            <Typography variant="sectionHeading" as="h3">
              Available Spell Levels
            </Typography>

            {availableLevels.map((level) => {
              const spellsForLevel = filteredSpellsByLevel[level] || [];
              if (spellsForLevel.length === 0) return null;

              return (
                <div key={level} className="learn-level">
                  <Select
                    visible
                    label={`Level ${level} Spells`}
                    value={selectedSpells[level] || ''}
                    onChange={(value) => handleSpellSelection(level, value)}
                    placeholder="Select a spell to learn..."
                    options={[
                      { value: '', label: 'Select a spell...' },
                      ...spellsForLevel.map((spell) => ({
                        value: spell.name,
                        label: spell.name,
                      })),
                    ]}
                  />

                  {selectedSpells[level] && (
                    <div className="learn-preview">
                      {(() => {
                        const selectedSpell = spellsForLevel.find((s) => s.name === selectedSpells[level]);
                        if (!selectedSpell) return null;

                        // Create a spell object with the required properties for SpellDetails
                        const spellWithLevel = {
                          ...selectedSpell,
                          spellLevel: level,
                          uniqueKey: `preview-${selectedSpell.name.toLowerCase().replace(/\s+/g, '-')}-${level}`,
                        };

                        return (
                          <SpellDetails inModal spell={spellWithLevel} showAccessibilityLabels={false} className="learn-preview__card" />
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="learn-state learn-none">
            <Typography variant="body">No new spells available</Typography>
            <Typography variant="caption">
              You either know all available spells for your current spell levels, or you don't have any spell slots yet.
            </Typography>
          </div>
        )}

        {/* Action Buttons */}
        <div className="learn-actions">
          <Button size="md" variant="secondary" onPress={handleClose}>
            Cancel
          </Button>
          {hasSelections && (
            <Button size="md" variant="primary" onPress={handleAddSpells}>
              Learn Selected Spells
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
