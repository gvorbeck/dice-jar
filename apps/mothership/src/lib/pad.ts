// Writes a whole number with leading zeros up to `width` digits, as the sheets show counters: pad(3, 2) is "03".
export const pad = (n: number, width: number): string => String(n).padStart(width, '0');
