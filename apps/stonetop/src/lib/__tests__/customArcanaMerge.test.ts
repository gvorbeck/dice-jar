import { describe, it, expect } from 'vitest';
import { changedCustomArcana, patchCharacterData } from '../gameMutations';
import type { Character, CustomArcanum } from '@/model';

const arcanum = (over: Partial<CustomArcanum> = {}): CustomArcanum => ({
  id: 'a1',
  tab: 'minor',
  name: 'Idol',
  description: '',
  parts: [
    { id: 'note', kind: 'text', label: 'Notes', value: '' },
    { id: 'track', kind: 'track', label: 'Favor', max: 3, value: 0 },
  ],
  ...over,
});
const character = (customArcana: CustomArcanum[]): Character => ({
  id: 'c1',
  name: 'Ada',
  playbook: 'blessed',
  level: 1,
  data: { customArcana },
});

describe('changedCustomArcana', () => {
  it('sends nothing when nothing changed', () => {
    expect(changedCustomArcana([arcanum()], [arcanum()])).toEqual([]);
  });
  it('sends a new arcanum whole', () => {
    expect(changedCustomArcana([], [arcanum()])).toEqual([arcanum()]);
  });
  it('sends an edited arcanum with only its changed parts', () => {
    const next = arcanum({ parts: [arcanum().parts[0]!, { id: 'track', kind: 'track', label: 'Favor', max: 3, value: 2 }] });
    const [sent] = changedCustomArcana([arcanum()], [next]);
    expect(sent?.parts.map((p) => p.id)).toEqual(['track']);
  });
});

describe('patchCharacterData with customArcana', () => {
  it('keeps another device’s edit to a different part of the same arcanum', () => {
    const stored = character([arcanum({ parts: [{ id: 'note', kind: 'text', label: 'Notes', value: 'from B' }, arcanum().parts[1]!] })]);
    // This tab last read the empty note and marked the track.
    const mine = arcanum({ parts: [arcanum().parts[0]!, { id: 'track', kind: 'track', label: 'Favor', max: 3, value: 2 }] });
    const sent = changedCustomArcana([arcanum()], [mine]);
    const [merged] = patchCharacterData(stored, { customArcana: sent }).data!.customArcana!;
    expect(merged?.parts).toEqual([
      { id: 'note', kind: 'text', label: 'Notes', value: 'from B' },
      { id: 'track', kind: 'track', label: 'Favor', max: 3, value: 2 },
    ]);
  });
  it('keeps another device’s arcanum when this tab saves a different one', () => {
    const stored = character([arcanum({ id: 'b' }), arcanum({ id: 'a1' })]);
    const out = patchCharacterData(stored, { customArcana: [arcanum({ id: 'a1', name: 'Renamed', parts: [] })] });
    expect(out.data!.customArcana!.map((a) => a.id)).toEqual(['b', 'a1']);
    expect(out.data!.customArcana![1]!.name).toBe('Renamed');
  });
  it('removes only the arcanum named in removedCustomArcanaIds, and drops the sentinel', () => {
    const stored = character([arcanum({ id: 'a' }), arcanum({ id: 'b' })]);
    const out = patchCharacterData(stored, { customArcana: [arcanum({ id: 'b' })], removedCustomArcanaIds: ['a'] });
    expect(out.data!.customArcana!.map((a) => a.id)).toEqual(['b']);
    expect(out.data).not.toHaveProperty('removedCustomArcanaIds');
  });
});
