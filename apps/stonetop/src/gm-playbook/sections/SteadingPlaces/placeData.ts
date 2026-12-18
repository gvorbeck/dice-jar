import type { SteadingData, SteadingPlace } from '@/model';

export const BUILT_IN_PLACES = ['The Stone', 'The Granary', 'Public House & Stables', 'Cistern', 'Pavilion of the Gods', 'Watchtowers'];

// The id comes from the name, so every tab and every load gives a seeded place the same id, and an NPC can link to it before the list is saved.
const seedId = (name: string) =>
  `place-${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;

// A name seen before (case aside) is a repeat and goes. Another name with the same id gets a numbered id, in list order, so it stays the same on every load.
export const seedPlaces = (legacyNames: string[] | undefined): SteadingPlace[] => {
  const names = new Set<string>();
  const ids = new Set<string>();
  return [...BUILT_IN_PLACES, ...(legacyNames ?? [])].flatMap((name) => {
    const key = name.trim().toLowerCase();
    if (names.has(key)) return [];
    names.add(key);
    let id = seedId(name);
    for (let n = 2; ids.has(id); n++) id = `${seedId(name)}-${n}`;
    ids.add(id);
    return [{ id, name }];
  });
};

// A steading that has never saved `places` shows the built-in places and the custom ones it kept in `placesOfInterest`.
export const placesOf = (steading: Partial<SteadingData> | undefined): SteadingPlace[] =>
  steading?.places ?? seedPlaces(steading?.placesOfInterest);

export interface PlaceFormState {
  name: string;
  tags: string[];
  notes: string;
}

export const EMPTY_PLACE_FORM: PlaceFormState = { name: '', tags: [], notes: '' };
