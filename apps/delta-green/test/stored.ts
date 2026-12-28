// A complete Agent as the live app stores it. The tests open it as the sheet.
import { newCharacter } from '../src/model/character';
import { freshLive } from '../src/model/live';

export const readyCharacter = () => {
  const c = newCharacter();
  const skills = ['Accounting', 'Bureaucracy', 'Demolitions', 'Disguise', 'Forensics', 'HUMINT', 'Law', 'Medicine', 'Pharmacy', 'SIGINT'];
  c.professionId = 'custom';
  c.custom = { name: 'Clerk', bonds: 1, skills, points: Array<number>(10).fill(50) };
  c.bonus = ['Search', 'Search', 'Drive', 'Drive', 'Stealth', 'Stealth', 'Occult', 'Occult'];
  c.bonds = [{ name: 'Ada', note: '' }];
  c.details.name = 'Grace';
  return c;
};

const character = readyCharacter();
export const agent = {
  name: 'Grace',
  codename: '',
  profession: 'Clerk',
  character,
  live: freshLive(character),
  createdAt: 1,
  updatedAt: 1,
};
