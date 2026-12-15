import { expect, it } from 'vitest';
import { saveText } from './saveText';

it('says what a sheet save is doing, and nothing before the first edit or after a failed save', () => {
  expect(saveText('saving')).toBe('Saving…');
  expect(saveText('saved')).toBe('Saved');
  expect(saveText('')).toBe('');
});
