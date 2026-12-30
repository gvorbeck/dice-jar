import { expect, it } from 'vitest';
import type { PlaybookType } from '@/model';
import { ALL_PLAYBOOK_MOVES } from './allPlaybookMoves';
import { PLAYBOOK_MOVE_LOADERS } from '.';

// Each playbook has a file of its own. A wrong line in the list gives a character the moves of another playbook.
it.each(Object.keys(PLAYBOOK_MOVE_LOADERS) as PlaybookType[])('%s loads its own moves', async (playbook) => {
  expect(await PLAYBOOK_MOVE_LOADERS[playbook]()).toBe(ALL_PLAYBOOK_MOVES[playbook]);
});
