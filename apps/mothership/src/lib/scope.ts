// The sensor scope's state, apart from the canvas that draws it. A look only: no rule, save or stored field depends on it.
import type { Ship } from '@/model/ship';
import { MEGADAMAGE } from '@/rules/data/ships';
import { navigationOffline } from '@/rules/ships';

/** The scope for a ship (Shipbreaker's Toolkit p. 35): static grows with Megadamage, and the transponder (p. 4) pings until all systems go offline at 08. */
export const scope = (s: Ship) => {
  const dim = s.megadamage >= 8;
  const sweep = dim ? 'stopped' : navigationOffline(s) ? 'stuttering' : 'sweeping';
  const ping = s.transponder && !dim;
  return {
    sweep,
    noise: s.megadamage / 9,
    ping,
    dim,
    abandon: s.megadamage >= 9,
    status: MEGADAMAGE[s.megadamage]!.name.toUpperCase(),
    label: `Sensor scope: ${sweep}, transponder ${ping ? 'pinging' : 'silent'}`,
  };
};
