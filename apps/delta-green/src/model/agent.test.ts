import { describe, expect, it } from 'vitest';
import { derived } from '@/rules';
import { readyCharacter } from '../../test/stored';
import { agentSchema, liveBefore, mergeAgents, type Agent } from './agent';
import { newCharacter } from './character';
import { followCharacter, freshLive, type Live } from './live';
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

describe('a save of someone else', () => {
  const character = readyCharacter();
  const live = freshLive(character);
  const played = (over: Partial<Live> = {}): Agent => ({ character, live: { ...live, ...over } });

  it('a hit from Discord before the first save of this tab is not lost', () => {
    // The server has no sheet yet, and the sheet that this tab started is not saved.
    const merged = mergeAgents({ character, live: null }, played({ notes: 'mine' }), played({ hp: live.hp - 3 }));
    expect(merged.live).toEqual({ ...live, hp: live.hp - 3, notes: 'mine' });
  });
  it('an Agent in creation takes the sheet that the bot started', () => {
    const open = { ...agent(), live: null };
    expect(mergeAgents(open, open, { ...open, live: { ...live, hp: 2 } }).live?.hp).toBe(2);
    expect(mergeAgents(open, open, open)).toEqual(open);
  });
  it('an open sheet stays when someone else goes back to an Agent without one', () => {
    const open = played();
    expect(mergeAgents(open, open, { ...open, live: null }).live).toEqual(open.live);
  });
  it('a check from Discord makes no half sheet for an Agent that has just lost its own', () => {
    expect(mergeAgents(played(), { ...agent(), live: null }, played({ checked: ['Law'], hp: 2 })).live).toBeNull();
  });
  it('checks of two writers add up', () => {
    const merged = mergeAgents(played({ checked: ['Law'] }), played({ checked: ['Law', 'Drive'] }), played({ checked: ['Law', 'Search'] }));
    expect(merged.live?.checked).toEqual(['Law', 'Drive', 'Search']);
  });
  it('healing from someone else opens the injury test again (p. 55)', () => {
    const hurt = played({ hp: 2, spent: { ...live.spent, injuryHp: 2 } });
    expect(mergeAgents(hurt, hurt, { ...hurt, live: { ...hurt.live!, hp: 5 } }).live?.spent.injuryHp).toBeNull();
  });
});

describe('the sheet after an undo in the creator', () => {
  const before = { character: readyCharacter(), live: null as Live | null };
  before.live = { ...freshLive(before.character), notes: 'played' };
  const cut = structuredClone(before.character);
  cut.stats.CON = 3;
  const now = { character: cut, live: followCharacter(before.live, before.character, cut) };

  it('gets back what the change cut', () => {
    expect(now.live!.hp).toBeLessThan(before.live!.hp);
    expect(liveBefore(before, now, before.character)).toEqual(before.live);
  });
  it('keeps a hit that came from Discord after the change', () => {
    const hit = { ...now, live: { ...now.live!, hp: 1 } };
    expect(liveBefore(before, hit, before.character)).toEqual({ ...before.live, hp: 1 });
  });
  it('goes away again when the change completed the character, but not when the bot started it', () => {
    const blank = { character: newCharacter(), live: null };
    const done = { character: before.character, live: freshLive(before.character) };
    expect(liveBefore(blank, done, blank.character)).toBeNull();
    expect(liveBefore(blank, { ...done, live: { ...done.live, hp: 1 } }, blank.character)?.hp).toBe(1);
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
