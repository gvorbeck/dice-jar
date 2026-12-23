import { usePreload } from '@dice-jar/browser';
import { preloadCriticalData } from '@/services';

// The windows of the sheets and of creation, so that one opened for the first time also works without a connection.
const preloadWindows = () =>
  Promise.all([
    import('@/components/domain/dice/DiceRollerModal'),
    import('@/components/domain/equipment/CustomEquipmentModal'),
    import('@/components/domain/spells/CustomSpellModal'),
    import('@/components/features/character/modals/CantripModal'),
    import('@/components/features/character/modals/LevelUpModal'),
    import('@/components/features/game/modals/CombatTrackerModal'),
    import('@/components/features/game/modals/EncounterGeneratorModal'),
    import('@/components/features/game/modals/TreasureGeneratorModal'),
  ]);

const loadAhead = () => Promise.all([preloadCriticalData(), preloadWindows()]);

export function useAppData() {
  usePreload(loadAhead);
}
