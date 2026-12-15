// Keeps a number between two limits, both included.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
