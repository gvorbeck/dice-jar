// How a character is saved: its document holds the record itself.
import { doc, getDoc, updateDoc, type DocumentData, type DocumentReference } from 'firebase/firestore';
import type { Paths, Store } from '@dice-jar/app';
import { mergeRemote } from '@dice-jar/diff';
import { createSaver, DamagedSheet, watchSaved } from '@dice-jar/firebase';
import type { CharacterData, PlaybookFeatures } from '@/model';
import { levelOf } from '@/rules/level';
import type { Sheet } from '../character';
import { GAMES_COLLECTION, getPlaybook } from './constants';
import { db } from './firebase';
import { readGame } from './gameDoc';
import { parseCharacters } from './gameParsing';
import { sharedLists, type Lists } from './sharedLists';

const ARCANA = ['arcanaMinor', 'arcanaMajor', 'customArcana'] as const;
type Arcana = Lists<(typeof ARCANA)[number]>;
type Followers = Lists<'followers'>;
/**
 * Maps that are always on the page, so that each entry saves on its own, also the first one.
 * shortcut: the first entry of a map inside `playbookFeatures` saves the whole map. Name those too if two devices share one playbook.
 */
const MAPS = [
  'appearance',
  'backgroundFreeText',
  'backgroundUses',
  'introductionAnswers',
  'introductionQuestions',
  'inventoryChecked',
  'inventorySmallChecked',
  'inventorySmallCounts',
  'inventoryUses',
  'specialPossessions',
  'specialPossessionUses',
  'typeMoveCheckList',
  'typeMoveCheckListLevels',
  'typeMoves',
  'typeMoveTakeNotes',
  'typeMoveTakes',
  'typeMoveUses',
  'typeMoveUses2',
] as const satisfies readonly (keyof CharacterData)[];
/** A set of texts, which more than one device adds to. */
const SETS = ['data.inserts'];

/**
 * An older character lacks some values. The page shows them, and the first change of one saves it. An older follower has no ID: its
 * place in the list is the same on every device.
 */
export const readSheet = (stored: DocumentData, id: string): Sheet => {
  const [character] = parseCharacters({ characters: [{ ...stored, id }] });
  if (!character) throw new DamagedSheet();
  const { data = {}, ...rest } = character;
  const { followers, ...features } = data.playbookFeatures ?? {};
  return {
    ...rest,
    data: {
      ...Object.fromEntries(MAPS.map((name) => [name, {}])),
      ...data,
      statHp: data.statHp || String(getPlaybook(character.playbook)!.hpMax), // each character has a known one (gameParsing.ts)
      statXp: data.statXp || '0',
      statLevel: data.statLevel || String(levelOf({ data, level: character.level })),
      playbookFeatures: {
        ...features,
        ...(followers?.length && { followers: followers.map((f, i) => ({ ...f, id: f.id ?? `old-${i}` })) }),
      },
    },
  };
};
const arcanaOf = ({ data }: Sheet) => Object.fromEntries(ARCANA.map((name) => [name, data[name] ?? []])) as unknown as Arcana;
const followersOf = ({ data }: Sheet) => ({ followers: data.playbookFeatures?.followers ?? [] }) as Followers;
/** What goes to the server field by field. */
const plainOf = ({ name, data }: Sheet) => {
  const { arcanaMinor: _a, arcanaMajor: _b, customArcana: _c, playbookFeatures, ...plain } = data;
  const { followers: _f, ...features } = playbookFeatures ?? {};
  return { name, data: { ...plain, playbookFeatures: features } };
};
type Plain = ReturnType<typeof plainOf>;
const withLists = (sheet: Sheet, { name, data }: Plain, arcana: Partial<Arcana>, { followers }: Followers): Sheet => ({
  ...sheet,
  name,
  data: {
    ...data,
    ...(arcana as Pick<CharacterData, keyof Arcana>),
    playbookFeatures: {
      ...data.playbookFeatures,
      ...(followers.length && { followers: followers as PlaybookFeatures['followers'] }),
    } as PlaybookFeatures,
  },
});

/** Every field saves on its own and queues offline. The arcana and the followers merge by ID (see `sharedLists.ts`). */
const listsOf = (ref: DocumentReference, id: string) => ({
  arcana: sharedLists(ref, { names: ARCANA, at: 'data', of: (stored) => arcanaOf(readSheet(stored, id)) }),
  followers: sharedLists(ref, {
    names: ['followers'],
    at: 'data.playbookFeatures',
    of: (stored) => followersOf(readSheet(stored, id)),
    dropsEmpty: true,
    queues: true,
  }),
});

export const characterStore = ({ ref }: Paths): Omit<Store<Sheet>, 'create'> => {
  const saver = createSaver();
  const open = new Map<string, ReturnType<typeof listsOf>>();
  const listsIn = (g: string, id: string) => {
    const key = `${g}/${id}`;
    const lists = open.get(key) ?? listsOf(ref(g, id), id);
    open.set(key, lists);
    return lists;
  };
  return {
    deleteIfBlank: () => Promise.resolve(),
    load: async (g, id) => {
      const [game, snap] = await Promise.all([readGame(doc(db, GAMES_COLLECTION, g)), getDoc(ref(g, id))]);
      if (!game || !snap.exists()) return null;
      const sheet = readSheet(snap.data(), id);
      const { id: storedId, level } = snap.data();
      // The rules refuse every save of an older character until it has these. Offline the write waits in the queue.
      if (storedId !== id || typeof level !== 'number') updateDoc(ref(g, id), { id, level: sheet.level }).catch(console.error);
      const { arcana, followers } = listsIn(g, id);
      saver.read(`${g}/${id}`, plainOf(sheet));
      arcana.read(arcanaOf(sheet));
      followers.read(followersOf(sheet));
      return sheet;
    },
    save: async (g, id, record) => {
      const sheet = readSheet(record, id); // as it comes back from the server, so that an empty value is not news
      const { arcana, followers } = listsIn(g, id);
      await Promise.all([
        saver.save(ref(g, id), `${g}/${id}`, plainOf(sheet), { sets: SETS }),
        arcana.save(arcanaOf(sheet)),
        followers.save(followersOf(sheet)),
      ]);
    },
    watch: (g, id, onRemote) => {
      const { arcana, followers } = listsIn(g, id);
      const stops = [
        watchSaved(
          saver,
          ref(g, id),
          `${g}/${id}`,
          (snap) => plainOf(readSheet(snap.data()!, id)),
          (remote, base) =>
            onRemote(remote as Sheet, (local) =>
              withLists(local, mergeRemote(base, plainOf(readSheet(local, id)), remote, SETS), arcanaOf(local), followersOf(local)),
            ),
          SETS,
        ),
        arcana.watch((base, remote) =>
          onRemote(remote as unknown as Sheet, (local) =>
            withLists(local, plainOf(local), arcana.merge(base, arcanaOf(local), remote), followersOf(local)),
          ),
        ),
        followers.watch((base, remote) =>
          onRemote(remote as unknown as Sheet, (local) =>
            withLists(local, plainOf(local), arcanaOf(local), followers.merge(base, followersOf(local), remote)),
          ),
        ),
      ];
      return () => stops.forEach((stop) => stop());
    },
  };
};
