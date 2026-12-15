// The heart monitor's numbers, apart from the canvas that draws them. A look only: no rule, save or stored field depends on it.

import { clamp } from '@dice-jar/clamp';

type Rng = () => number;

/** Stress mapped to the monitor: e is 0 at the lowest Stress (2) and 1 at the highest (20). An Android reads a signal in Hz, not a pulse. */
export const vitals = (stress: number, flat: boolean, android = false) => {
  const e = clamp((stress - 2) / 18, 0, 1);
  const rate = flat ? null : Math.round(android ? 310 + e * 590 : 62 + e * 118);
  const reading = android
    ? `Signal monitor: ${rate === null ? 'no signal' : `${rate} hertz`}`
    : `Heart monitor: ${rate === null ? 'no pulse' : `${rate} beats per minute`}`;
  return {
    e,
    rate,
    unit: android ? 'HZ' : 'BPM',
    alert: flat || stress >= 15,
    noisy: stress >= 18,
    label: `${reading}, Stress ${stress}`,
  };
};

/** A failed Panic Check jolts the trace: this long, this fast, with fast noise. */
export const JOLT = { seconds: 3.5, bpm: 190 };

export interface Beat {
  at: number;
  gap: number;
  amp: number;
  odd: boolean;
}

/** The beat starting at `at`: the gap and height drift more, and odd beats come more often, as e rises. */
export const nextBeat = (at: number, bpm: number, e: number, rng: Rng): Beat => ({
  at,
  gap: (60 / bpm) * (1 + (rng() - 0.5) * e * 1.1),
  amp: 1 + (rng() - 0.5) * e * 0.9,
  odd: e > 0.4 && rng() < (e - 0.4) * 0.6,
});

/** Turns per second of an Android's wave: it runs faster as e rises. */
export const carrierSpeed = (e: number) => 1.2 + 2.4 * e;

/**
 * An Android's trace at `phase` radians: a smooth wave when calm that turns squarer and noisier as e rises, centred on 0.
 * The caller grows the phase at carrierSpeed, so a change of speed bends the wave instead of breaking it. `rough` adds the same fast noise as `signal`.
 */
export const carrier = (t: number, phase: number, e: number, rough: boolean, rng: Rng) => {
  const wave = Math.sin(phase);
  const v = (Math.tanh(wave * (1 + 6 * e)) / Math.tanh(1 + 6 * e)) * 0.55 + (rng() - 0.5) * e * e * 0.28;
  return rough ? v * 0.7 + Math.sin(t * 38) * 0.18 + (rng() - 0.5) * 0.3 : v;
};

const bump = (p: number, at: number, sd: number, a: number) => a * Math.exp(-((p - at) ** 2) / (2 * sd * sd));

/** The trace's height at time `t` in the current beat: P, Q, R, S and T waves, or a dip and a lift on an odd beat. `rough` cuts it and adds fast noise. */
export const signal = (t: number, b: Beat, e: number, rough: boolean, rng: Rng) => {
  const p = t - b.at;
  let v = b.odd
    ? bump(p, 0.16, 0.05, -0.6) + bump(p, 0.3, 0.05, 0.75)
    : bump(p, 0.08, 0.025, 0.14) +
      bump(p, 0.16, 0.014, -0.14) +
      bump(p, 0.2, 0.018, 1) +
      bump(p, 0.24, 0.016, -0.32) +
      bump(p, 0.4, 0.045, 0.3);
  v = v * b.amp + Math.sin(t * 2.1) * 0.12 * e + (rng() - 0.5) * e * e * 0.28;
  return rough ? v * 0.7 + Math.sin(t * 38) * 0.18 + (rng() - 0.5) * 0.3 : v;
};
