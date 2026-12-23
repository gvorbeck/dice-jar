import { describe, it, expect } from 'vitest';
import { normalizeCurrency, payGold, updateCharacterCurrency } from './currency';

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

// Core Rules p. 10 (Money): coins of any kind can pay, at 1 pp = 5 gp, 1 ep = 5 sp, 1 gp = 10 sp = 100 cp.
describe('payGold', () => {
  const coins = (over: Partial<Record<'platinum' | 'gold' | 'electrum' | 'silver' | 'copper', number>>) => ({
    platinum: 0,
    gold: 0,
    electrum: 0,
    silver: 0,
    copper: 0,
    ...over,
  });
  it('pays with the small coins when the gold is not enough', () => {
    expect(payGold(coins({ gold: 11, silver: 9 }), 11.8)).toEqual(coins({ silver: 1 }));
  });
  it('gives change in smaller coins', () => {
    expect(payGold(coins({ platinum: 1 }), 0.05)).toEqual(coins({ gold: 4, silver: 9, copper: 5 }));
  });
  it('breaks a gold piece only when the small coins are not enough', () => {
    expect(payGold(coins({ gold: 1, silver: 10 }), 0.3)).toEqual(coins({ gold: 1, silver: 7 }));
  });
  it('gives no negative coins for a purse with part of a coin', () => {
    expect(payGold(coins({ gold: 0.29 }), 0.29)).toEqual(coins({}));
  });
  it('takes nothing when all the coins are not enough', () => expect(payGold(coins({ gold: 1, silver: 9 }), 2)).toBeNull());
});
