import { describe, expect, it } from 'vitest';
import { derived } from '@/rules';
import { agentSchema, type Agent } from './agent';
import { newCharacter } from './character';
import { freshLive } from './live';
import { isBlankAgent, summary } from './summary';
import { featureRows, fileRows, skillText, statRows, tieRows } from './text';

const agent = (): Agent => {
  const c = newCharacter();
  Object.assign(c.details, { name: ' Ada ', codename: 'ALPHA' });
  c.professionId = 'physician';
  c.stats.STR = 17;
  c.bonds = [
    { name: 'Sam', note: 'brother' },
    { name: 'Kim', note: '' },
  ];
  c.motivations = ['', 'Truth'];
  Object.assign(c, { veteran: 'unnatural', disorder: 'Amnesia' });
  return { character: c, live: null };
};

describe('the stored Agent', () => {
  it('stays without a sheet while something is open, and opens the injury test above 2 HP (p. 55)', () => {
    const a = agent();
    expect(agentSchema.parse(a).live).toBeNull();
    const live = freshLive(a.character);
    live.spent.injuryHp = 2;
    expect(agentSchema.parse({ ...a, live }).live?.spent.injuryHp).toBeNull();
    expect(agentSchema.safeParse({ ...a, live: { ...live, hp: -1 } }).success).toBe(false);
  });
  it('has a summary, and is blank only when nothing was written', () => {
    expect(summary(agent())).toEqual({ name: 'Ada', codename: 'ALPHA', profession: 'Physician' });
    expect(isBlankAgent(agent())).toBe(false);
    const blank = newCharacter();
    expect(isBlankAgent({ character: blank, live: null })).toBe(true);
    expect(isBlankAgent({ character: blank, live: freshLive(blank) })).toBe(false);
  });
});

it('writes the personnel file as rows, each with its own label', () => {
  const c = agent().character;
  expect(fileRows(c)).toEqual([
    { label: 'Profession', value: 'Physician' },
    { label: 'Name', value: 'Ada' },
    { label: 'Codename', value: 'ALPHA' },
  ]);
  expect(featureRows(c).map((r) => r.label)).toEqual(['Strength']);
  expect(statRows(c)[0]!.value).toMatch(/^17 · ×5 = 85% · /);
  const ties = tieRows(c, derived(c).bondScore);
  expect(ties.slice(0, 4)).toEqual([
    { label: 'Bond 1: Sam', value: '10 · brother' },
    { label: 'Bond 2: Kim', value: 10 },
    { label: 'Motivation 1', value: 'Truth' },
    { label: 'Disorder', value: 'Amnesia' },
  ]);
  expect(ties.at(-1)!.value).toBe('☐ ☐ ☐');
  expect(new Set(ties.map((r) => r.label)).size).toBe(ties.length);
  expect(tieRows(newCharacter(), 10)[0]!.label).toMatch(/^SAN loss/);
  const line = { key: 'Law', base: 0, professional: 40, bonus: 0, veteran: 0, adjust: -5, total: 35 };
  expect(skillText(line)).toBe('35%, professional, adjusted -5');
  expect(skillText({ ...line, professional: null, adjust: 0 })).toBe('35%');
});
