import { expect, it } from 'vitest';
import { sessionText } from './session';

const agents = [
  { id: 'a', name: 'ALPHA' },
  { id: 'b', name: 'BRAVO' },
];
it('names the gains and the agents that were not saved (p. 28)', () => {
  expect(sessionText(agents, { gains: {}, failed: [] })).toBe('No agent had checked skills that could advance.');
  expect(sessionText(agents, { gains: { a: [['Law', 2]], b: [] }, failed: [] })).toBe('Skills advanced. ALPHA: Law +2.');
  expect(sessionText(agents, { gains: {}, failed: ['b'] })).toBe('Could not save BRAVO. Check your connection and press again.');
});
