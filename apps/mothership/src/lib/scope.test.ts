import { describe, expect, it } from 'vitest';
import { newShip } from '@/model/ship';
import { scope } from './scope';

const at = (megadamage: number, transponder = true) => scope({ ...newShip(), megadamage, transponder });

// Megadamage levels from the Shipbreaker's Toolkit, p. 35. The transponder from p. 4.
describe('scope', () => {
  it('sweeps clean with no Megadamage, and pings while the transponder is on', () => {
    expect(at(0)).toMatchObject({ sweep: 'sweeping', noise: 0, ping: true, dim: false, abandon: false, status: 'ALL SYSTEMS NORMAL' });
    expect(at(0, false).ping).toBe(false);
  });
  it('adds static with each point of Megadamage', () => {
    expect(at(1).noise).toBeGreaterThan(0);
    expect(at(5).noise).toBeGreaterThan(at(4).noise);
    expect(at(9).noise).toBe(1);
  });
  it('names the worst Megadamage result', () => expect(at(6).status).toBe('LIFE SUPPORT SYSTEMS OFFLINE'));
  it('stutters once navigation is offline, at 03', () => {
    expect(at(2).sweep).toBe('sweeping');
    expect(at(3).sweep).toBe('stuttering');
  });
  it('stops, dims and goes silent when dead in the water, at 08', () => {
    expect(at(7)).toMatchObject({ dim: false, ping: true });
    expect(at(8)).toMatchObject({ sweep: 'stopped', dim: true, ping: false, abandon: false });
  });
  it('calls to abandon ship at 09', () => expect(at(9)).toMatchObject({ abandon: true, status: 'ABANDON SHIP!' }));
  it('describes the screen for a screen reader', () => {
    expect(at(0).label).toBe('Sensor scope: sweeping, transponder pinging');
    expect(at(3, false).label).toBe('Sensor scope: stuttering, transponder silent');
  });
});
