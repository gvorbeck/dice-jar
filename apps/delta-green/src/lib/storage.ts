import { store } from '@dice-jar/browser';

/** localStorage key of the Agent saved by the old local-only editor. Shared so the game page can test for it without loading the sheet model. */
export const SAVED_AGENT_KEY = 'dg.character';
/** Where an unreadable or already-added saved Agent is kept, in case it's still needed. */
export const SAVED_AGENT_BAK = `${SAVED_AGENT_KEY}.bak`;

/** True when an Agent saved by the old local-only editor is still in this browser. */
export const hasSavedAgent = () => store.get(SAVED_AGENT_KEY) !== null;
/** Once that Agent is added to a game, stop offering it; a `.bak` copy stays in case the write never lands. */
export const forgetSavedAgent = () => {
  const s = store.get(SAVED_AGENT_KEY);
  if (s !== null && store.set(SAVED_AGENT_BAK, s)) store.remove(SAVED_AGENT_KEY); // only once the copy is safe
};
