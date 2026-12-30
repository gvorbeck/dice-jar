import { describe, it, expect } from 'vitest';
import { BUILT_IN_PLACES, placesOf, seedPlaces } from './placeData';

describe('seedPlaces', () => {
  it('lists the built-in places first, with ids that stay the same on every load', () => {
    const seeded = seedPlaces(undefined);
    expect(seeded.map((p) => p.name)).toEqual(BUILT_IN_PLACES);
    expect(seeded[0]).toEqual({ id: 'place-the-stone', name: 'The Stone' });
    expect(seedPlaces(undefined)).toEqual(seeded);
  });

  it('adds the saved custom places after the built-in ones', () => {
    const seeded = seedPlaces(['Old Mill', 'Brin’s Hut']);
    expect(seeded.slice(-2)).toEqual([
      { id: 'place-old-mill', name: 'Old Mill' },
      { id: 'place-brin-s-hut', name: 'Brin’s Hut' },
    ]);
  });

  it('drops a custom place with the same id as an earlier one', () => {
    const seeded = seedPlaces(['The Stone', 'Old Mill', 'old mill']);
    expect(seeded).toHaveLength(BUILT_IN_PLACES.length + 1);
    expect(seeded.at(-1)).toEqual({ id: 'place-old-mill', name: 'Old Mill' });
  });

  it('keeps a custom place whose name differs but gives the same id, with an id of its own', () => {
    const seeded = seedPlaces(['Old Mill', 'Old-Mill', 'Мельница', 'Хата']);
    expect(seeded.slice(-4).map((p) => p.name)).toEqual(['Old Mill', 'Old-Mill', 'Мельница', 'Хата']);
    expect(new Set(seeded.map((p) => p.id)).size).toBe(seeded.length);
    expect(seedPlaces(['Old Mill', 'Old-Mill', 'Мельница', 'Хата'])).toEqual(seeded);
  });

  it('never gives a numbered id that a later place has as its own', () => {
    expect(seedPlaces(['Old Mill', 'Old-Mill', 'Old Mill 2']).slice(-3)).toEqual([
      { id: 'place-old-mill', name: 'Old Mill' },
      { id: 'place-old-mill-3', name: 'Old-Mill' },
      { id: 'place-old-mill-2', name: 'Old Mill 2' },
    ]);
  });
});

describe('placesOf', () => {
  it('returns the saved places once the steading has them', () => {
    expect(placesOf({ places: [{ id: 'p1', name: 'Mill' }], placesOfInterest: ['Old Mill'] })).toEqual([{ id: 'p1', name: 'Mill' }]);
  });

  it('returns no places when the saved list is empty', () => {
    expect(placesOf({ places: [] })).toEqual([]);
  });

  it('seeds the places before the steading has any', () => {
    expect(placesOf(undefined)).toEqual(seedPlaces(undefined));
    expect(placesOf({ placesOfInterest: ['Old Mill'] })).toEqual(seedPlaces(['Old Mill']));
  });
});
