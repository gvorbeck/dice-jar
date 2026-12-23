import { describe, it, expect } from 'vitest';
import { normalizeCurrency, updateCharacterCurrency } from './currency';

const purse = (gold: number) => ({ currency: { platinum: 0, gold, electrum: 0, silver: 0, copper: 0 } });

// Core Rules p. 10 (Money): 1 gp = 10 sp, and 1 sp = 10 cp.
describe('updateCharacterCurrency', () => {
  it('keeps half a gold piece as 5 silver', () => {
    expect(updateCharacterCurrency(purse(10), 'gold', 9.5).currency).toEqual({ platinum: 0, gold: 9, electrum: 0, silver: 5, copper: 0 });
  });

  it('keeps one copper piece off a gold piece as 9 silver and 9 copper', () => {
    expect(updateCharacterCurrency(purse(10), 'gold', 9.99).currency).toMatchObject({ gold: 9, silver: 9, copper: 9 });
  });

  it('does not go below zero', () => {
    expect(updateCharacterCurrency(purse(1), 'gold', -2).currency.gold).toBe(0);
  });
});

describe('normalizeCurrency', () => {
  it('turns 69.9 gp into 69 gp and 9 sp', () => {
    expect(normalizeCurrency({ gold: 69.9 })).toMatchObject({ gold: 69, silver: 9, copper: 0 });
  });

  it('makes no 10 copper pieces out of a rounding error', () => {
    expect(normalizeCurrency({ gold: 100 - 62.1 })).toMatchObject({ gold: 37, silver: 9, copper: 0 });
  });

  it('adds the part of a coin to the coins of the smaller type that are already held', () => {
    expect(normalizeCurrency({ gold: 1.5, silver: 3 })).toMatchObject({ gold: 1, silver: 8 });
  });
});
