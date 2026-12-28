// Its own file, because the first download of every page reads it (game.ts).
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V'];
/** p. 6: Jump and Class together, as J1C-II. */
export const designation = (s: { jump: number; shipClass: number }) => `J${s.jump}C-${ROMAN[s.shipClass] ?? s.shipClass}`;
