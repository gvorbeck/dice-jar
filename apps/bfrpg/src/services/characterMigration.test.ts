import { describe, expect, it } from 'vitest';
import type { DocumentData } from 'firebase/firestore';
import { mockBasicCharacter } from '@/test/mocks/character-data';
import { needsMigration, processCharacterData } from './characterMigration';
import { SCHEMA_VERSION } from './documentSchemas';

const stored = (extra: Record<string, unknown>) => {
  const { schemaVersion: _v, settings: _s, ...character } = structuredClone(mockBasicCharacter);
  return { ...character, ...extra } as DocumentData; // what a snapshot hands needsMigration
};

describe('needsMigration', () => {
  it('is false for a character saved today: schemaVersion and no settings.version', () => {
    expect(needsMigration(stored({ schemaVersion: SCHEMA_VERSION }))).toBe(false);
  });

  it('is true for one saved before schemaVersion', () => {
    expect(needsMigration(stored({ settings: { version: 2.6 } }))).toBe(true);
  });

  it('is true when a settings.version is still stored, so the migration removes it', () => {
    expect(needsMigration(stored({ schemaVersion: SCHEMA_VERSION, settings: { version: 2.6 } }))).toBe(true);
  });

  it('is true when neither version is stored', () => {
    expect(needsMigration(stored({}))).toBe(true);
  });

  it("is false for processCharacterData's own output", () => {
    expect(needsMigration(processCharacterData(stored({ settings: { version: 2.5 } })) as never)).toBe(false);
  });
});

describe('processCharacterData settings', () => {
  it('drops settings.version and keeps the other settings', () => {
    const out = processCharacterData(stored({ schemaVersion: SCHEMA_VERSION, settings: { version: 2.6, useCoinWeight: true } }));
    expect(out.settings).toEqual({ useCoinWeight: true });
    expect(out.schemaVersion).toBe(SCHEMA_VERSION);
  });
});

describe('processCharacterData hp', () => {
  it('keeps a legacy character at 0 hit points at 0, not full health', () => {
    const out = processCharacterData(stored({ settings: { version: 2.5 }, hp: { points: 0, max: 8 } }));
    expect(out.hp.current).toBe(0);
    expect(out.hp.max).toBe(8);
  });
});
