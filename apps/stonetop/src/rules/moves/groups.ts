import type { MoveDefinition } from '@/model';
import { BASIC_MOVES } from './basic';
import { EXPEDITION_MOVES } from './expedition';
import { FOLLOWER_MOVES } from './follower';
import { HOMEFRONT_MOVES } from './homefront';
import { SPECIAL_MOVES } from './special';

/** The moves that every character has. */
export interface MoveGroup {
  label: string;
  helperText: string;
  moves: MoveDefinition[];
  emptyText: string;
}

export const MOVE_GROUPS: MoveGroup[] = [
  {
    label: 'Basic Moves',
    helperText: 'These are the most commonly triggered moves, the ones that can come up in many different contexts.',
    moves: BASIC_MOVES,
    emptyText: 'No basic moves yet.',
  },
  {
    label: 'Special Moves',
    helperText: 'These moves are always in play, but they either affect other moves or are triggered by very specific circumstances.',
    moves: SPECIAL_MOVES,
    emptyText: 'No special moves yet.',
  },
  {
    label: 'Follower Moves',
    helperText: 'These moves apply when you interact with your **followers** (page 64).',
    moves: FOLLOWER_MOVES,
    emptyText: 'No follower moves yet.',
  },
  {
    label: 'Expedition Moves',
    helperText: 'These moves apply when you prepare for, undertake, or return from an expedition.',
    moves: EXPEDITION_MOVES,
    emptyText: 'No expedition moves yet.',
  },
  {
    label: 'Homefront Moves',
    helperText: "These moves apply during downtime, or when you're interacting with a steading's population and resources.",
    moves: HOMEFRONT_MOVES,
    emptyText: 'No homefront moves yet.',
  },
];
