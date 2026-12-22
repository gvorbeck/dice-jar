import { useEffect } from 'react';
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

export function useAppData() {
  useEffect(() => {
    const preload = () => {
      // A file that fails to load stays failed for the whole visit.
      if (!navigator.onLine) return;
      // shortcut: on a weak connection a failure here can reload the page once (stale-build). Upgrade if players report it.
      Promise.all([preloadCriticalData(), preloadWindows()]).catch((error) => {
        console.warn('Failed to preload critical data:', error);
      });
    };
    preload();
    window.addEventListener('online', preload);
    return () => window.removeEventListener('online', preload);
  }, []);
}
