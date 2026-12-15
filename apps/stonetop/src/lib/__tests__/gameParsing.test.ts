import { describe, it, expect } from 'vitest';
import { parseCharacters, parseDiceRolls, parseSteading, parseThreats } from '../gameParsing';

const base = {
  id: 'r1',
  characterId: 'gm',
  characterName: 'GM',
  moveName: '',
  stat: 'nothing',
  dice: [],
  mod: 0,
  total: 9,
  mode: 'normal',
  band: null,
  createdAt: 1,
};

describe('parseDiceRolls', () => {
  it('keeps notation and breakdown on free-form rolls', () => {
    const [roll] = parseDiceRolls([{ ...base, notation: '2d6+1', breakdown: '[4, 4] + 1' }]) ?? [];
    if (!roll) throw new Error('no roll parsed');
    expect(roll.notation).toBe('2d6+1');
    expect(roll.breakdown).toBe('[4, 4] + 1');
  });

  it('keeps the Burn Brightly flag only when it is true', () => {
    expect(parseDiceRolls([{ ...base, burned: true }])?.[0]).toHaveProperty('burned', true);
    expect(parseDiceRolls([{ ...base, burned: false }])?.[0]).not.toHaveProperty('burned');
    expect(parseDiceRolls([base])?.[0]).not.toHaveProperty('burned');
  });

  it('leaves them off legacy move rolls', () => {
    const [roll] = parseDiceRolls([base]) ?? [];
    expect(roll).not.toHaveProperty('notation');
    expect(roll).not.toHaveProperty('breakdown');
  });
});

describe('parseThreats', () => {
  const threat = { id: 't1', name: 'Nia', type: 'wildcard', tracker: 'homefront' };

  it('reads a threat with only the fields it needs', () => {
    expect(parseThreats([threat])).toEqual([threat]);
  });

  it('keeps every optional field', () => {
    const full = {
      ...threat,
      instinct: 'to befriend spiders',
      description: 'A girl.',
      portents: [{ id: 'p1', text: 'Sets up a shrine', done: true }],
      impendingDoom: 'It kills someone',
      stakes: 'How will the town react?',
      crossedOff: true,
    };
    expect(parseThreats([full])).toEqual([full]);
  });

  it('leaves crossedOff off unless it is true', () => {
    expect(parseThreats([{ ...threat, crossedOff: false }])?.[0]).not.toHaveProperty('crossedOff');
  });

  it('drops a threat it cannot read and keeps the rest', () => {
    const bad = [{ id: 't2' }, { ...threat, id: 't3', type: 'dragon' }, { ...threat, id: 't4', tracker: 'faraway' }, 'x', null];
    expect(parseThreats([...bad, threat])).toEqual([threat]);
  });

  it('drops a portent it cannot read and keeps the rest', () => {
    const portents = [
      { id: 'p1', text: 'ok', done: false },
      { id: 'p2', text: 7, done: false },
      { id: 'p3', text: 'no flag' },
      { text: 'no id', done: false },
      'x',
    ];
    expect(parseThreats([{ ...threat, portents }])?.[0]?.portents).toEqual([{ id: 'p1', text: 'ok', done: false }]);
  });

  it('is undefined when there is no list', () => {
    expect(parseThreats(undefined)).toBeUndefined();
    expect(parseThreats('x')).toBeUndefined();
  });
});

describe('parseCharacters — custom moves', () => {
  it('keeps a character’s custom moves, so a write-back does not erase them', () => {
    const customMoves = [{ id: 'm1', name: 'Howl', text: 'When you howl, roll +CHA.' }];
    const [c] = parseCharacters({ characters: [{ id: 'c1', name: 'A', playbook: 'ranger', level: 1, data: { customMoves } }] });
    expect(c?.data?.customMoves).toEqual(customMoves);
  });
  it('drops malformed custom moves', () => {
    const [c] = parseCharacters({
      characters: [{ id: 'c1', name: 'A', playbook: 'ranger', level: 1, data: { customMoves: [{ id: 'm1' }, 'x'] } }],
    });
    expect(c?.data?.customMoves).toEqual([]);
  });
});

describe('a character level the reader repairs', () => {
  it.each([
    [undefined, 1],
    [null, 1],
    ['2', 2],
    ['high', 1],
    [3, 3],
  ])('reads level %j as %j, the same way a restore stores it', (level, expected) => {
    const [c] = parseCharacters({ characters: [{ id: 'c1', name: 'A', playbook: 'ranger', level }] });
    expect(c?.level).toBe(expected);
  });
});

// The old first Harnessing the Stream box (saved by position) meant "a reservoir, and some way for water to flow uphill"; it is now two boxes with keys of their own (Book 1, p. 157).
describe('Harnessing the Stream boxes saved before it was split', () => {
  const OLD = 'harnessing-the-stream__req__b1i0__0';
  const UPHILL = 'harnessing-the-stream__req__b1iuphill__0';
  const AQUEDUCTS = 'harnessing-the-stream__req__b1i1__0';
  const RESERVOIR = 'harnessing-the-stream__req__b1ireservoir__0';

  it('counts the old tick for both new boxes, and leaves the aqueduct box alone', () => {
    expect(parseSteading({ improvements: { [OLD]: true, [AQUEDUCTS]: false } })?.improvements).toEqual({
      [OLD]: true,
      [AQUEDUCTS]: false,
      [UPHILL]: true,
      [RESERVOIR]: true,
    });
  });

  it('keeps a box the GM has since cleared', () => {
    expect(parseSteading({ improvements: { [OLD]: true, [RESERVOIR]: false, [UPHILL]: true } })?.improvements).toEqual({
      [OLD]: true,
      [RESERVOIR]: false,
      [UPHILL]: true,
    });
  });

  it('adds nothing when the old box was never ticked, or only the new uphill box is', () => {
    expect(parseSteading({ improvements: { [AQUEDUCTS]: true } })?.improvements).toEqual({ [AQUEDUCTS]: true });
    expect(parseSteading({ improvements: { [UPHILL]: true } })?.improvements).toEqual({ [UPHILL]: true });
  });
});

describe('Seasons Change notes', () => {
  it('keeps each season’s notes and drops one that is not text', () => {
    const notes = { springNotes: 'Mill: +1 Surplus on 7+', summerNotes: '', autumnNotes: 'Granary: +1d4', winterNotes: 3 };
    expect(parseSteading(notes)).toEqual({ springNotes: 'Mill: +1 Surplus on 7+', summerNotes: '', autumnNotes: 'Granary: +1d4' });
  });
});

// Firestore rejects undefined values, and saves are diffs against the parsed copy, so a missing field must stay missing.
describe('a field missing from the stored document', () => {
  const hasUndefined = (v: unknown): boolean =>
    Array.isArray(v)
      ? v.some(hasUndefined)
      : v !== null && typeof v === 'object'
        ? Object.values(v).some((x) => x === undefined || hasUndefined(x))
        : false;

  it('is left out, not set to undefined', () => {
    const [character] = parseCharacters({
      characters: [{ id: 'c', name: 'C', playbook: 'blessed', data: { inventoryChecked: { rope: true } } }],
    });
    const steading = parseSteading({ npcs: [{ id: 'n', name: 'N' }], debilities: { lacking: true } });
    expect(hasUndefined(character)).toBe(false);
    expect(hasUndefined(steading)).toBe(false);
    expect(Object.keys(character!.data!)).toEqual(['inventoryChecked']);
  });

  it('keeps small item counts and drops entries that are not whole numbers of 1 or more', () => {
    const [character] = parseCharacters({
      characters: [
        {
          id: 'c',
          name: 'C',
          playbook: 'blessed',
          data: { inventorySmallCounts: { waterskin: 2, gloves: 'two', cup: 0, comb: -3, awl: 1.5, chalk: Number.NaN } },
        },
      ],
    });
    expect(character!.data!.inventorySmallCounts).toEqual({ waterskin: 2 });
  });

  it('leaves out data the reader could not use', () => {
    const [character] = parseCharacters({ characters: [{ id: 'c', name: 'C', playbook: 'blessed', data: 'bad' }] });
    expect('data' in character!).toBe(false);
  });
});

describe('parseCharacters — custom arcana', () => {
  const arcanum = {
    id: 'a1',
    tab: 'minor',
    name: 'Idol',
    description: '',
    parts: [
      { id: 'p1', kind: 'text', label: 'Notes', value: '' },
      { id: 'p2', kind: 'track', label: 'Favor', max: 3, value: 1 },
      { id: 'p3', kind: 'list', label: 'Rites', items: [{ id: 'i1', text: 'Pray', checked: true }] },
    ],
  };
  const read = (customArcana: unknown) =>
    parseCharacters({ characters: [{ id: 'c1', name: 'A', playbook: 'ranger', level: 1, data: { customArcana } }] })[0]?.data?.customArcana;

  it('keeps a custom arcanum with all three part types', () => {
    expect(read([arcanum])).toEqual([arcanum]);
  });
  it('drops a malformed part but keeps the arcanum', () => {
    expect(read([{ ...arcanum, parts: [...arcanum.parts, { id: 'p4', kind: 'track', label: 'Bad' }] }])).toEqual([arcanum]);
  });
  it('clamps a track’s size and marks instead of dropping the part', () => {
    const [a] = read([{ ...arcanum, parts: [{ id: 'p', kind: 'track', label: 'Big', max: 100000, value: 99999 }] }])!;
    expect(a?.parts).toEqual([{ id: 'p', kind: 'track', label: 'Big', max: 12, value: 12 }]);
  });
  it('drops an arcanum with no valid tab or a bad shape', () => {
    expect(read([{ ...arcanum, tab: 'other' }, 'x', { id: 'a2' }])).toEqual([]);
  });
});
