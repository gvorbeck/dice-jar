/**
 * Data barrel file
 * Centralized exports for all game data
 */

// Export race and class collections
export { allRaces } from './races/index.ts';
export { allClasses } from './classes/index.ts';

// Export JSON data with proper typing
export { default as cantripData } from './magic/cantrips.json' with { type: 'json' };
