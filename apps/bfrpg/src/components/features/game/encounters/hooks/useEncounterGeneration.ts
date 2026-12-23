import { useState, useCallback, useRef } from 'react';
import { useLatest, useToast } from '@dice-jar/browser';
import { getRandomTableResult, rollForEncounter, delay, createCombatantFromEncounter } from '@/utils';
import type { GameCombatant, Monster } from '@/types';
import { ENCOUNTER_CONSTANTS } from '@/constants';

interface UseEncounterGenerationProps {
  currentTable: readonly string[];
  tableDice: string;
  onAddToCombat: ((combatant: GameCombatant) => void) | undefined;
  onOpenCombatTracker: (() => void) | undefined;
}

export function useEncounterGeneration({ currentTable, tableDice, onAddToCombat, onOpenCombatTracker }: UseEncounterGenerationProps) {
  const [currentEncounter, setCurrentEncounter] = useState<string | null>(null);
  const [encounterOccurs, setEncounterOccurs] = useState<boolean | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const { addToast } = useToast();

  // The callback holds the game it was made with, so the newest one is called after the wait.
  const latestAdd = useLatest(onAddToCombat);
  const isAdding = useRef(false);

  // Function to add encounter to combat tracker
  const handleAddToCombatTracker = useCallback(async () => {
    if (!currentEncounter || !latestAdd.current || isAdding.current) return;
    isAdding.current = true;

    // Loaded on demand, as the Bestiary does: the list is large.
    let monsters: Monster[];
    try {
      monsters = (await import('@/data/monsters.json')).default as unknown as Monster[];
    } catch (error) {
      console.error('Error loading monsters:', error);
      addToast(`Couldn't add ${currentEncounter}. Check your connection and try again.`, 'error');
      return;
    } finally {
      isAdding.current = false;
    }
    const combatant = createCombatantFromEncounter(currentEncounter, monsters);
    latestAdd.current?.(combatant);

    addToast(`${combatant.name} added to Combat Tracker`, 'success');

    // Optionally open the combat tracker
    if (onOpenCombatTracker) {
      setTimeout(() => {
        onOpenCombatTracker();
      }, 500); // Small delay to let the user see the success notification
    }
  }, [currentEncounter, latestAdd, onOpenCombatTracker, addToast]);

  const generateEncounter = useCallback(async () => {
    if (!currentTable.length) {
      addToast('No encounter table available for the selected type.', 'error');
      return;
    }

    setIsGenerating(true);
    setCurrentEncounter(null);
    setEncounterOccurs(null);

    try {
      // Simulate rolling for encounter occurrence
      await delay(ENCOUNTER_CONSTANTS.GENERATION_DELAY);

      // Roll 1d6 for encounter check (1 = encounter occurs)
      const encounterHappens = rollForEncounter();

      setEncounterOccurs(encounterHappens);

      if (encounterHappens) {
        // Get a random encounter from the table
        const encounter = getRandomTableResult(currentTable, tableDice);

        // Add a small delay for UX
        await delay(ENCOUNTER_CONSTANTS.RESULT_DELAY);
        if (encounter) {
          setCurrentEncounter(encounter);
          addToast(`Encounter generated: ${encounter}`, 'success');
        } else {
          addToast('Failed to select encounter from table.', 'error');
        }
      } else {
        addToast('No encounter occurs this time.', 'info');
      }
    } catch (error) {
      console.error('Error generating encounter:', error);
      addToast(error instanceof Error ? error.message : 'An unknown error occurred while generating the encounter.', 'error');
      // Reset states on error
      setEncounterOccurs(null);
      setCurrentEncounter(null);
    } finally {
      setIsGenerating(false);
    }
  }, [currentTable, tableDice, addToast]);

  const resetEncounter = useCallback(() => {
    setCurrentEncounter(null);
    setEncounterOccurs(null);
  }, []);

  return {
    currentEncounter,
    encounterOccurs,
    isGenerating,
    generateEncounter,
    handleAddToCombatTracker,
    resetEncounter,
  };
}
