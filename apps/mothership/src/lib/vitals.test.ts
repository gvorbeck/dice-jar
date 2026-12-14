import { describe, expect, it } from 'vitest';
import { carrier, carrierSpeed, nextBeat, signal, vitals } from './vitals';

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
  it('reads in BPM for a human and in Hz for an Android, rising with Stress', () => {
    expect(vitals(7, false).unit).toBe('BPM');
    expect(vitals(2, false, true)).toMatchObject({ rate: 310, unit: 'HZ' });
    expect(vitals(20, false, true).rate).toBe(900);
    expect(vitals(7, false, true).label).toBe('Signal monitor: 474 hertz, Stress 7');
    expect(vitals(7, true, true).label).toBe('Signal monitor: no signal, Stress 7');
  });
});

describe('carrier', () => {
  // A phase that grows at carrierSpeed, as the monitor keeps it.
  const samples = (e: number) =>
    Array.from({ length: 2000 }, (_, i) => carrier(i / 200, (2 * Math.PI * carrierSpeed(e) * i) / 200, e, false, mid));
  const nearPeak = (vs: number[]) => vs.filter((v) => Math.abs(v) > 0.45).length / vs.length;
  it('is a steady wave when calm, the same after a full turn of its phase', () => {
    expect(carrier(0.3, 1, 0, false, mid)).toBeCloseTo(carrier(0.3, 1 + 2 * Math.PI, 0, false, mid));
  });
  it('runs faster as Stress rises', () => expect(carrierSpeed(1)).toBeGreaterThan(carrierSpeed(0)));
  it('turns square as Stress rises', () => expect(nearPeak(samples(1))).toBeGreaterThan(nearPeak(samples(0)) + 0.2));
  it('is centred on 0, so the monitor keeps its tallest samples evenly above and below', () => {
    const vs = samples(0.5);
    expect(vs.reduce((a, v) => a + v, 0) / vs.length).toBeCloseTo(0, 1);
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
