// Spell and equipment lists, loaded on first use so they stay out of the main bundle. The browser keeps a loaded module, so there is no cache here.
// A file that fails to load (a chunk gone after a deploy) rejects, so the caller's error state or the stale-build reload handles it.

import type { Equipment, Spell } from '../types/index.ts';
import { CHARACTER_CLASSES } from '../constants/index.ts';

const READ_MAGIC = 'Read Magic';

// Valid character class IDs for validation
const VALID_CLASS_IDS = new Set(Object.values(CHARACTER_CLASSES) as string[]);

// No `with { type: 'json' }` on these lazy imports: Vite's dev server serves JSON as JavaScript, so the browser would refuse it. The node scripts never call them.
const spells = async () => (await import('../data/magic/spells.json')).default as Spell[];

/** Every item, with none owned. */
export async function loadAllEquipment(): Promise<Equipment[]> {
  const { default: allEquipment } = await import('../data/equipment/equipment.json');
  return allEquipment.map((item) => ({ ...item, amount: 0 })) as Equipment[];
}

/** A class's spells, of one level or all; combination classes use the Magic-User list. */
export async function loadSpellsForClass(classId: string, level?: number): Promise<Spell[]> {
  // Validate classId for known classes (allow custom classes to pass through)
  if (!VALID_CLASS_IDS.has(classId) && !classId.startsWith('custom-')) {
    console.warn(`Unknown class ID: ${classId}`);
  }

  const key =
    classId === CHARACTER_CLASSES.FIGHTER_MAGIC_USER || classId === CHARACTER_CLASSES.MAGIC_USER_THIEF
      ? CHARACTER_CLASSES.MAGIC_USER
      : classId;
  return (await spells()).filter((spell) => {
    const spellLevel = spell.level[key as keyof typeof spell.level];
    if (spellLevel === null || spellLevel === undefined) return false;
    if (level !== undefined && spellLevel !== level) return false;
    // A first level Magic-User already knows Read Magic (Core Rules, p. 8), so it isn't offered.
    return !(key === CHARACTER_CLASSES.MAGIC_USER && level === 1 && spell.name === READ_MAGIC);
  });
}

/** Every spell that is first level for any class, for custom classes; spellcasters already know Read Magic. */
export async function loadAllFirstLevelSpells(): Promise<Spell[]> {
  return (await spells()).filter((spell) => Object.values(spell.level).includes(1) && spell.name !== READ_MAGIC);
}

/** Every spell of every level, for custom classes; spellcasters already know Read Magic. */
export async function loadAllSpells(): Promise<Spell[]> {
  return (await spells()).filter((spell) => spell.name !== READ_MAGIC);
}

/** Fetches the data files on the pages that use them, so their lists open at once, also without a connection. */
export async function preloadCriticalData(): Promise<void> {
  await Promise.all([loadAllEquipment(), spells()]);
}
