// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NOTATION_MAX_LENGTH } from '@dice-jar/dice';
import { Dice } from './Dice';
import { freeRoll } from './freeRoll';

const act = vi.fn();
const field = () => screen.getByLabelText<HTMLInputElement>('Dice');
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const roll = (dice: string) => {
  fireEvent.change(field(), { target: { value: dice } });
  press('Roll dice');
};

beforeEach(() => {
  act.mockClear();
  vi.spyOn(Math, 'random').mockReturnValue(0.999); // every die shows its top face
  render(<Dice read={freeRoll} act={act} />);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('writes the dice from the keys, and two of one kind are one term', () => {
  ['d6', 'd6', 'd8'].forEach(press);
  expect(field().value).toBe('2d6+d8');
});

it('moves the modifier up and down, and drops it at zero', () => {
  press('d20');
  press('Add 1');
  expect(field().value).toBe('d20+1');
  press('Subtract 1');
  expect(field().value).toBe('d20');
  press('Clear');
  expect(field().value).toBe('');
});

it('gives the page each roll, and shows it', () => {
  roll('2d6+1');
  expect(act).toHaveBeenCalledWith({ label: '2d6+1', detail: '[6, 6] + 1 = 13', total: 13 });
  expect(screen.getByRole('listitem').textContent).toMatch(/2d6\+1.*13/);
});

it('keeps the last six rolls, the newest one first, and a press takes one again', () => {
  [4, 6, 8, 10, 12, 20, 100].forEach((sides) => roll(`d${sides}`));
  const rolls = screen.getAllByRole('listitem').map((e) => e.textContent);
  expect(rolls).toHaveLength(6);
  expect(rolls[0]).toContain('d100');
  press(/^d6 /);
  expect(field().value).toBe('d6');
});

it('says at the field what is wrong, gives the page the same words, and keeps no roll', () => {
  roll('nope');
  expect(act).toHaveBeenCalledWith({ label: 'Dice', detail: 'Unexpected "n".' });
  expect(field().getAttribute('aria-invalid')).toBe('true');
  expect(screen.queryByRole('listitem')).toBeNull();
  press('d6');
  expect(field().getAttribute('aria-invalid')).toBeNull();
});

it('takes no more text than the rules of the database', () => expect(field().maxLength).toBe(NOTATION_MAX_LENGTH));
