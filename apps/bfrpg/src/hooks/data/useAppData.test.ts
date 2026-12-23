import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { preloadCriticalData } from '@/services';
import { useAppData } from './useAppData';

vi.mock('@/services', () => ({ preloadCriticalData: vi.fn(() => Promise.resolve()) }));
// The real windows would load in the background, and finish or not before the test ends.
vi.mock('@/components/domain/dice/DiceRollerModal', () => ({}));
vi.mock('@/components/domain/equipment/CustomEquipmentModal', () => ({}));
vi.mock('@/components/domain/spells/CustomSpellModal', () => ({}));
vi.mock('@/components/features/character/modals/CantripModal', () => ({}));
vi.mock('@/components/features/character/modals/LevelUpModal', () => ({}));
vi.mock('@/components/features/game/modals/CombatTrackerModal', () => ({}));
vi.mock('@/components/features/game/modals/EncounterGeneratorModal', () => ({}));
vi.mock('@/components/features/game/modals/TreasureGeneratorModal', () => ({}));

const SRC = join(import.meta.dirname, '../..');

// The browser tests cannot see this: the development server loads the windows anyway.
describe('the windows downloaded ahead', () => {
  it('are every window that loads on first use', () => {
    const windows = (file: string) =>
      [...readFileSync(join(SRC, file), 'utf8').matchAll(/import\('[^']*\/(\w+Modal)'\)/g)].map((m) => m[1]);
    const lazy = windows('components/modals/LazyModals.tsx');
    expect(lazy.length).toBeGreaterThan(0);
    expect(windows('hooks/data/useAppData.ts').sort()).toEqual(lazy.sort());
  });
});

describe('useAppData', () => {
  // A file that fails to load stays failed for the whole visit, so nothing is tried offline.
  it('downloads nothing ahead without a connection', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { unmount } = renderHook(useAppData);
    expect(preloadCriticalData).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    window.dispatchEvent(new Event('online'));
    expect(preloadCriticalData).toHaveBeenCalled();
    unmount();
  });
});
