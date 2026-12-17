import type { SteadingData, SteadingPlace } from '@/model';

export const BUILT_IN_PLACES = ['The Stone', 'The Granary', 'Public House & Stables', 'Cistern', 'Pavilion of the Gods', 'Watchtowers'];

// The id comes from the name, so every tab and every load gives a seeded place the same id, and an NPC can link to it before the list is saved.
const seedId = (name: string) =>
  `place-${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;

export const seedPlaces = (legacyNames: string[] | undefined): SteadingPlace[] => {
  const seen = new Set<string>();
  return [...BUILT_IN_PLACES, ...(legacyNames ?? [])]
    .map((name) => ({ id: seedId(name), name }))
    .filter(({ id }) => !seen.has(id) && !!seen.add(id));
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
