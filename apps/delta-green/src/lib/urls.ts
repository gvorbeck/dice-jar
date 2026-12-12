import { gameUrl } from '@dice-jar/game-id';

export const agentUrl = (g: string, a: string) => `${gameUrl(g)}/a/${a}`;
