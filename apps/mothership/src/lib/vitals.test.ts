import { describe, expect, it } from 'vitest';
import { nextBeat, signal, vitals } from './vitals';

const mid = () => 0.5; // a random source that adds no wobble

describe('vitals', () => {
  it('runs from 62 BPM at the lowest Stress to 180 at the highest', () => {
    expect(vitals(2, false).rate).toBe(62);
    expect(vitals(11, false).rate).toBe(121);
    expect(vitals(20, false).rate).toBe(180);
  });
  it('keeps the excitement between 0 and 1 outside the Stress range', () => {
    expect(vitals(0, false)).toMatchObject({ e: 0, rate: 62 });
    expect(vitals(30, false)).toMatchObject({ e: 1, rate: 180 });
  });
  it('has no BPM when flat', () => expect(vitals(7, true).rate).toBeNull());
  it('uses alert ink from Stress 15, or when flat', () => {
    expect(vitals(14, false).alert).toBe(false);
    expect(vitals(15, false).alert).toBe(true);
    expect(vitals(2, true).alert).toBe(true);
  });
  it('adds fast noise from Stress 18', () => {
    expect(vitals(17, false).noisy).toBe(false);
    expect(vitals(18, false).noisy).toBe(true);
  });
  it('describes itself for screen readers', () => {
    expect(vitals(7, false).label).toBe('Heart monitor: 95 beats per minute, Stress 7');
    expect(vitals(7, true).label).toBe('Heart monitor: no pulse, Stress 7');
  });
});

describe('nextBeat', () => {
  it('spaces calm beats exactly 60 / BPM seconds apart', () => {
    expect(nextBeat(1, 60, 0, Math.random)).toEqual({ at: 1, gap: 1, amp: 1, odd: false });
  });
  it('lets the gap and height drift by up to e × 55% and e × 45%', () => {
    expect(nextBeat(0, 60, 1, () => 0).gap).toBeCloseTo(0.45);
    expect(nextBeat(0, 60, 1, () => 0.999999).amp).toBeCloseTo(1.45);
  });
  it('only skips beats once e passes 0.4', () => {
    expect(nextBeat(0, 60, 0.4, () => 0).odd).toBe(false);
    expect(nextBeat(0, 60, 1, () => 0).odd).toBe(true);
  });
});

describe('signal', () => {
  const calm = nextBeat(0, 60, 0, mid);
  it('peaks at the R spike, 0.2 seconds into a calm beat', () => {
    expect(signal(0.2, calm, 0, false, mid)).toBeCloseTo(1, 1);
    expect(signal(0.7, calm, 0, false, mid)).toBeCloseTo(0, 2);
  });
  it('dips then lifts on an odd beat', () => {
    const odd = { ...calm, odd: true };
    expect(signal(0.16, odd, 0, false, mid)).toBeLessThan(-0.5);
    expect(signal(0.3, odd, 0, false, mid)).toBeGreaterThan(0.7);
  });
  it('cuts the beat to 70% and adds a fast wave when rough', () => {
    expect(signal(0.2, calm, 0, true, mid)).toBeCloseTo(0.7 + Math.sin(0.2 * 38) * 0.18, 1);
  });
});
