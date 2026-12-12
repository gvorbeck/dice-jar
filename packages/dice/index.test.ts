import { describe, it, expect } from 'vitest';
import { netMode, roll, rollNotation, shuffle, withDie, withModifier } from './index';

describe('roll', () => {
  it('returns the outcome of valid notation', () => {
    expect(roll('2d6+1', () => 0.5)).toEqual({ notation: '2d6+1', total: 9, breakdown: '[4, 4] + 1' });
  });
  it('throws on notation the parser rejects', () => {
    expect(() => roll('1d0')).toThrow('Invalid dice notation "1d0"');
    expect(() => roll('101d6')).toThrow();
  });
});

// Deterministic rng: yields the given faces for a die with `sides` sides, in order. (face-1)/sides + a
// nudge lands floor(r*sides)+1 on the face.
const seq = (sides: number, faces: number[]) => {
  let i = 0;
  return () => (faces[i++ % faces.length]! - 1 + 0.5) / sides;
};

const total = (input: string, rng?: () => number) => {
  const r = rollNotation(input, rng);
  if (!r.ok) throw new Error(r.error);
  return r.outcome;
};

describe('rollNotation', () => {
  it('rolls NdS and sums', () => {
    const o = total('3d6', seq(6, [2, 5, 6]));
    expect(o.total).toBe(13);
    expect(o.breakdown).toBe('[2, 5, 6]');
  });

  it('treats a missing count as 1 and ignores case/whitespace', () => {
    const o = total(' D20 ', seq(20, [17]));
    expect(o.notation).toBe('d20');
    expect(o.total).toBe(17);
  });

  it('applies flat modifiers', () => {
    expect(total('2d6+3', seq(6, [1, 2])).total).toBe(6);
    expect(total('2d6-3', seq(6, [1, 2])).total).toBe(0);
  });

  it('keeps highest / lowest', () => {
    expect(total('4d6kh3', seq(6, [1, 6, 5, 3])).total).toBe(14);
    expect(total('4d6k3', seq(6, [1, 6, 5, 3])).total).toBe(14);
    expect(total('2d20kl1', seq(20, [4, 18])).total).toBe(4);
  });

  it('drops lowest / highest and marks them in the breakdown', () => {
    const o = total('4d6dl1', seq(6, [1, 6, 5, 3]));
    expect(o.total).toBe(14);
    expect(o.breakdown).toBe('[(1), 6, 5, 3]');
    expect(total('4d6dh1', seq(6, [1, 6, 5, 3])).total).toBe(9);
  });

  it('explodes max-face dice', () => {
    // 6 explodes into 6 which explodes into 2.
    const o = total('1d6!', seq(6, [6, 6, 2]));
    expect(o.total).toBe(14);
    expect(o.breakdown).toBe('[6, 6, 2]');
  });

  it('supports percentile and fudge dice', () => {
    expect(total('d%', seq(100, [42])).total).toBe(42);
    const f = total('4dF', () => 0.99); // top third → +1 each
    expect(f.total).toBe(4);
  });

  it('handles multiple groups, multiplication, division and parentheses', () => {
    expect(total('1d6+1d4', () => 0).total).toBe(2); // rng 0 → face 1 on each group
    expect(total('2*3+4').total).toBe(10);
    expect(total('(1d8+2)*2', seq(8, [3])).total).toBe(10);
    expect(total('7/2').total).toBe(3);
    expect(total('-2+5').total).toBe(3);
  });

  it('accepts × and ÷', () => {
    expect(total('3×2÷4').total).toBe(1);
  });

  it.each([
    ['', /Enter a roll/],
    ['2d', /sides/],
    ['d1', /sides/],
    ['d1001', /sides/],
    ['0d6', /1–100/],
    ['101d6', /1–100/],
    ['2d6+', /ends early/],
    ['2d6)', /Unexpected/],
    ['(2d6', /closing/],
    ['hello', /Unexpected/],
    ['5/0', /divide/],
    ['4dF!', /explode/],
  ])('rejects %j', (input, message) => {
    const r = rollNotation(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(message);
  });

  it('caps total dice per roll (including explosions)', () => {
    const r = rollNotation('100d6+100d6+100d6+1d6', () => 0.5);
    expect(r.ok).toBe(false);
    // Always-max exploding dice would loop forever without the cap.
    const bomb = rollNotation('1d6!', () => 0.999);
    expect(bomb.ok).toBe(false);
  });

  it('rejects absurdly long numbers', () => {
    expect(rollNotation('99999999999*99999999999').ok).toBe(false);
  });
});

describe('withDie', () => {
  it('starts, bumps a matching trailing die, and appends a different one', () => {
    expect(withDie('', 6)).toBe('d6');
    expect(withDie('d6', 6)).toBe('2d6');
    expect(withDie('2d6', 8)).toBe('2d6+d8');
    expect(withDie('2d6+d8', 8)).toBe('2d6+2d8');
    expect(withDie('4d6kh3', 6)).toBe('4d6kh3+d6');
  });
});

describe('withModifier', () => {
  it('adds, nudges and drops the trailing modifier', () => {
    expect(withModifier('', 1)).toBe('');
    expect(withModifier('2d6', 1)).toBe('2d6+1');
    expect(withModifier('2d6+1', -1)).toBe('2d6');
    expect(withModifier('2d6', -2)).toBe('2d6-2');
    expect(withModifier('2d6-1', 3)).toBe('2d6+2');
  });
});

describe('rollNotation limits', () => {
  it('rejects overlong input and unsafe totals instead of throwing', () => {
    expect(rollNotation('('.repeat(5000)).ok).toBe(false);
    expect(rollNotation(Array(70).fill('999999').join('*')).ok).toBe(false);
  });
});

describe('shuffle', () => {
  it('swaps each slot with the one the rng picks, and leaves the input alone', () => {
    const input = ['a', 'b', 'c'];
    expect(shuffle(input, () => 0)).toEqual(['b', 'c', 'a']);
    expect(shuffle(input, () => 0.999)).toEqual(['a', 'b', 'c']);
    expect(input).toEqual(['a', 'b', 'c']);
  });
});

describe('netMode', () => {
  it.each([
    [[], 'normal'],
    [['normal', 'normal'], 'normal'],
    [['adv'], 'adv'],
    [['dis', 'normal'], 'dis'],
    [['adv', 'adv'], 'adv'],
    [['adv', 'dis'], 'normal'],
    [['adv', 'adv', 'dis'], 'normal'],
  ] as const)('%j nets to %s', (modes, net) => {
    expect(netMode(...modes)).toBe(net);
  });
});
