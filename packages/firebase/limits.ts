/** Limits that the rules, the pages and the Functions share. The first three: what the rules of a roll log accept. */
export const MAX_LABEL = 120;
export const MAX_DETAIL = 1000;
export const MAX_TOTAL = 9_999_999;
/** A free game holds this many characters, and premium lifts the limit. A game already past it keeps its characters but adds no more. */
export const FREE_CHARACTERS = 5;
/** How long the rules still see premium after its date: a device that was offline sends its new characters late. */
export const GRACE_DAYS = 7;
