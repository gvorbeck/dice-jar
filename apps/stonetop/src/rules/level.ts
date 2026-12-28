import type { Character } from '@/model';

/** The level that the player sees. The Stats section stores it as text, and an older character has only the number. */
export const levelOf = ({ level, data }: Pick<Character, 'level' | 'data'>) => Number(data?.statLevel) || level;

/** The XP that the next level costs (Book 1, pp. 53 and 81). */
export const xpToLevel = (level: number) => 6 + 2 * level;
