import { createRoot } from 'react-dom/client';
import { mount } from '@dice-jar/app/draft';
import { game } from '../src/game';
import { newCharacter } from '../src/model/character';
import { freshLive } from '../src/model/live';

/** Two Agents for the Handler panels: one hurt, one in creation. */
const hurt = newCharacter();
hurt.professionId = 'anthropologist';
hurt.details.name = 'Ada';
hurt.bonds = [{ name: 'Sam', note: '' }];
const live = { ...freshLive(hurt), hp: 2, statLoss: { DEX: 3 } };
const agents = [
  { id: 'a', data: { name: 'Ada', codename: 'ALPHA', profession: 'Anthropologist', character: hurt, live } },
  { id: 'b', data: { name: 'Bo', codename: '', profession: '', character: newCharacter(), live: null } },
  { id: 'c', data: { name: 'Cy', codename: '', profession: '', character: { broken: true }, live } },
];
const others = { c: agents };

// The same split as `main.tsx` of step 8b: an old sheet link has its own page.
if (location.hash.startsWith('#sheet=')) {
  const { default: Shared } = await import('../src/custom/Shared');
  createRoot(document.getElementById('root')!).render(<Shared hash={location.hash} />);
} else mount(game.records, () => others, game.panels);
