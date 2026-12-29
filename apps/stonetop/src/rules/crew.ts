// The crew of the Marshal (Book 1, the Marshal playbook).
import type { RadioOption } from '@/model';
export const CREW_HP_BASE = 6;
export const CREW_DAMAGE_DICE = ['d6', 'd8', 'd10'] as const;
export const CREW_SIZE = 6;

export const TAG_ITEMS = [
  { id: 'archers', label: 'archers' },
  { id: 'athletic', label: 'athletic' },
  { id: 'brave', label: 'brave' },
  { id: 'cunning', label: 'cunning' },
  { id: 'devoted', label: 'devoted' },
  { id: 'hardy', label: 'hardy' },
  { id: 'intimidating', label: 'intimidating' },
  { id: 'observant', label: 'observant' },
  { id: 'patient', label: 'patient' },
  { id: 'respected', label: 'respected' },
  { id: 'stealthy', label: 'stealthy' },
  { id: 'warriors', label: 'warriors' },
];

export const INSTINCT_OPTIONS: RadioOption[] = [
  {
    value: 'To bicker, infight, and hold grudges',
    label: 'To bicker, infight, and hold grudges',
    description: '',
  },
  {
    value: 'To hew to tradition and superstition',
    label: 'To hew to tradition and superstition',
    description: '',
  },
  {
    value: 'To indulge their baser instincts',
    label: 'To indulge their baser instincts',
    description: '',
  },
  {
    value: 'To lord over others',
    label: 'To lord over others',
    description: '',
  },
  {
    value: 'To take needless risks',
    label: 'To take needless risks',
    description: '',
  },
  {
    value: 'To take things too far',
    label: 'To take things too far',
    description: '',
  },
];

export const COST_OPTIONS: RadioOption[] = [
  {
    value: 'Merry-making, as a group',
    label: 'Merry-making, as a group',
    description: '',
  },
  {
    value: 'Public recognition and respect, honor',
    label: 'Public recognition and respect, honor',
    description: '',
  },
  {
    value: 'Risks taken, by you, to help them',
    label: 'Risks taken, by you, to help them',
    description: '',
  },
  {
    value: 'Victories won against worthy foes',
    label: 'Victories won against worthy foes',
    description: '',
  },
  {
    value: 'Wealth gained for themselves or Stonetop',
    label: 'Wealth gained for themselves or Stonetop',
    description: '',
  },
];

export interface InventoryItem {
  id: string;
  label: string;
  weight?: 1 | 2;
}

export const INVENTORY_ITEMS: InventoryItem[] = [
  { id: 'hatchet', label: '**Hatchet**, iron *(hand, thrown, x piercing)*' },
  { id: 'spear', label: '**Spear**, iron *(close, thrown, x piercing)*' },
  {
    id: 'bow',
    label: '**Bow & iron arrows** *(near, x piercing, ○ low ammo, ○ all out)*',
  },
  {
    id: 'shield',
    label: '**Shield** *(+1 armor, +1 Readiness on a 7+ to Defend)*',
    weight: 2,
  },
  { id: 'hides', label: '**Thick hides** *(1 armor, warm)*', weight: 2 },
  { id: 'cloak', label: '**Cloak** *(warm)*' },
  {
    id: 'supplies',
    label: '**Supplies** *(4+Prosperity uses per crew member)*',
  },
];

export const CREW_PEOPLE = [
  '**Names:** Aled, Culhwich, Eira, Gerat, Glaw, Harri, Lowri, Mervyn, Nesta',
  '**Tags:** *animal-lover, big, bully, cynical, drunkard, eager, gambler, greedy, grumpy, gullible, heartthrob, honest, kind, lewd, little, naive, old, popular, proud, rookie, reckless, shameless, sharp-eyed, short-tempered*',
  "**Traits:** __'s kid/sibling/parent/cousin/__, bald, crush on __, grudge against __, hates __, idolizes __, jokes, messy, missing eye/finger/hand/__, misses their kids, nightmares, recently married, religious, scars, skinny, sharp-tongued, sings, snores, tells tall tales, too serious, troubles at home, whistles, whittler",
];
