// How the GM playbook is saved: `content` and `iWonder` of the game document, and one document for each threat.
import { collection, deleteDoc, doc, getDocs, onSnapshot, setDoc, updateDoc, type QuerySnapshot } from 'firebase/firestore';
import type { Paths, Store } from '@dice-jar/app';
import { diffPaths, mergeRemote, trackSaves } from '@dice-jar/diff';
import { createSaver, updatePairs, watchSaved } from '@dice-jar/firebase';
import type { Threat } from '@/model';
import type { GmPage } from '../gm';
import { GAMES_COLLECTION } from './constants';
import { db } from './firebase';
import { readGame, withGame } from './gameDoc';
import { parseContent, parseThreats } from './gameParsing';
import { byId, mergeLists, sameList } from './listById';

const threatsOf = (g: string) => collection(db, GAMES_COLLECTION, g, 'threats');
const threatRef = (g: string, id: string) => doc(db, GAMES_COLLECTION, g, 'threats', id);

const NO_CONTENT = { excluded: '', veiled: '', specialHandling: '' };
/** The part in the game document. Every field is always there, so that each one saves on its own. */
const textOf = (raw: Record<string, unknown> = {}) => ({
  content: parseContent(raw['content']) ?? NO_CONTENT,
  iWonder: typeof raw['iWonder'] === 'string' ? raw['iWonder'] : '',
});
/** The threats as they come back from the server, so that an empty value is not news. */
const listOf = (page: GmPage) => parseThreats(page.threatList) ?? [];

export const gmStore = ({ ref }: Paths): Store<GmPage> => {
  const saver = createSaver();
  const threats = trackSaves();
  const orders = new Map<string, number>(); // the place of each threat, also of a removed one: Undo gives it back

  const read = (snap: QuerySnapshot): Threat[] => {
    const docs = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    for (const d of docs) orders.set(d.id, Number((d as { order?: unknown }).order) || 0);
    return (parseThreats(docs) ?? []).sort((a, b) => orders.get(a.id)! - orders.get(b.id)!);
  };
  const orderOf = (id: string) => {
    const order = orders.get(id) ?? Math.max(-1, ...orders.values()) + 1;
    orders.set(id, order);
    return order;
  };
  /** Each write is on its way at once, so offline it is not lost. */
  const saveThreats = async (g: string, next: Threat[]) => {
    const base = threats.base(g) as Threat[];
    if (sameList(base, next)) return;
    const before: Partial<Record<string, Threat>> = byId(base);
    const kept = new Set(next.map((t) => t.id));
    await threats.send(g, next, () =>
      Promise.all([
        ...next.map((t) => {
          const old = before[t.id];
          if (!old) return setDoc(threatRef(g, t.id), { ...t, order: orderOf(t.id) });
          const leaves = diffPaths(old, t);
          return leaves.length ? updateDoc(threatRef(g, t.id), ...updatePairs(leaves)) : undefined;
        }),
        ...base.filter((t) => !kept.has(t.id)).map((t) => deleteDoc(threatRef(g, t.id))),
      ]),
    );
  };
  return {
    ...withGame,
    load: async (g) => {
      const game = await readGame(ref(g, ''));
      if (!game) return null;
      const threatList = read(await getDocs(threatsOf(g)));
      threats.read(g, threatList);
      saver.read(g, textOf(game));
      return { ...textOf(game), threatList };
    },
    save: async (g, _id, page) => {
      const text = saver.save(ref(g, ''), g, textOf(page as Record<string, unknown>));
      await Promise.all([text, saveThreats(g, listOf(page))]);
    },
    watch: (g, _id, onRemote) => {
      const stopText = watchSaved(
        saver,
        ref(g, ''),
        g,
        (snap) => textOf(snap.data()),
        (remote, base) =>
          onRemote(remote, (local) => ({ ...local, ...mergeRemote(base, textOf(local as Record<string, unknown>), remote) })),
      );
      const stopThreats = onSnapshot(
        threatsOf(g),
        { includeMetadataChanges: true }, // else the end of a write of this tab is not reported
        (snap) => {
          const base = threats.base(g) as Threat[] | undefined;
          // The copy of this browser can hold only some of the threats, and a write on its way is not on the server.
          if (!base || snap.metadata.hasPendingWrites || snap.metadata.fromCache) return;
          const remote = read(snap);
          if (sameList(base, remote)) return;
          threats.read(g, remote);
          onRemote({ threatList: remote }, (local) => ({ ...local, threatList: mergeLists(base, listOf(local), remote) }));
        },
        () => {}, // offline or denied: the page keeps working from its own state
      );
      return () => {
        stopText();
        stopThreats();
      };
    },
  };
};
