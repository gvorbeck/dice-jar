import { createContext, useContext } from 'react';
import type { Game } from './types';

/** The game file, and the title of the Home page. `startApp` gives them to every shared page. */
export const GameContext = createContext<{ game: Game; home: string } | null>(null);

export function useGameFile() {
  const value = useContext(GameContext);
  if (!value) throw new Error('A shared page needs GameContext: use startApp');
  return value;
}
