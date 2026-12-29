import { doc } from 'firebase/firestore';
import { saveGuarded } from '@dice-jar/firebase';
import { BURN_BRIGHTLY_COST, requireBurnBrightly } from './burnBrightly';
import { readSheet } from './characterStore';
import { GAMES_COLLECTION } from './constants';
import { db } from './firebase';
import { applyStatDeltas } from './statDeltas';

const SAVE_MS = 700; // the page saves a change after a pause of 600 ms
/**
 * Takes the XP of Burn Brightly on the server, so that two devices cannot spend the same XP. `shown` is the XP on the page. The server
 * can lack it while the page saves, and the payment waits for that.
 */
export const payBurn = async (g: string, id: string, shown: string | undefined) => {
  const ref = doc(db, GAMES_COLLECTION, g, 'characters', id);
  for (let i = 0; i < 4; i++) {
    let same = false;
    await saveGuarded(ref, (snap) => {
      const { data } = readSheet(snap.data()!, id);
      same = data.statXp === shown;
      const paid = same ? applyStatDeltas(data, { statXp: -BURN_BRIGHTLY_COST }, requireBurnBrightly) : data;
      return [{ data: { statXp: data.statXp } }, { data: { statXp: paid.statXp } }];
    });
    if (same) return;
    await new Promise((done) => setTimeout(done, SAVE_MS));
  }
  throw new Error('The XP changed on another device. Try again.');
};
