import { describe, expect, it, vi } from 'vitest';
import { PREMIUM, premiumRefusal, rollLine } from './discord';

const game = (supporterUntil?: number) => ({ exists: true, get: () => supporterUntil });

describe('premiumRefusal', () => {
  const renew = vi.fn(async (): Promise<number | null> => null);
  const refusal = premiumRefusal(renew);

  it('refuses a game that never had premium, without asking Polar', async () => {
    await expect(refusal('a', game())).resolves.toBe(PREMIUM);
    expect(renew).not.toHaveBeenCalled();
  });
  it('passes a running lease, and renews one that ran out', async () => {
    await expect(refusal('b', game(Date.now() + 1000))).resolves.toBeUndefined();
    await expect(refusal('c', game(1))).resolves.toBe(PREMIUM);
    renew.mockResolvedValueOnce(Date.now() + 1000);
    await expect(refusal('d', game(1))).resolves.toBeUndefined();
  });
});

describe('rollLine', () => {
  const roll = { characterName: '**Mab**', label: 'Check (STR)', detail: 'd20 3 = 3', total: 3 };

  it('reads like the roll log, with typed Markdown defused', () => {
    expect(rollLine(roll)).toBe('**\\*\\*Mab\\*\\*** · Check \\(STR\\) · d20 3 = 3');
  });
  it('does not show half of a number where it cuts a long roll', () => {
    expect(rollLine({ ...roll, detail: '99 '.repeat(300) })).not.toMatch(/ 9…/);
  });
  it('keeps the total of a long roll in view', () => {
    expect(rollLine({ ...roll, detail: `${'1+'.repeat(400)}= 400`, total: 400 })).toMatch(/… = 400$/);
  });
});
