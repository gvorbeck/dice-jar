// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NameTitle } from './NameTitle';

const save = vi.fn();
const pencil = () => screen.getByRole('button', { name: 'Edit hero name' });
const box = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Name of the hero' });
beforeEach(() => {
  save.mockReset();
  render(
    <NameTitle what="hero" value="Ada" max={5} onSave={save} mark={<i>premium</i>}>
      Ada the Brave
    </NameTitle>,
  );
});
afterEach(cleanup);

it('shows the title, and the pencil turns it into an input with the stored name', async () => {
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ada the Bravepremium');
  expect(screen.queryByRole('textbox')).toBeNull();
  await userEvent.click(pencil());
  expect([box().value, document.activeElement === box(), box().selectionEnd]).toEqual(['Ada', true, 3]);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Ada the Brave'); // the page keeps its heading
});

it('saves on Enter without the spaces around the name, up to the limit, and gives the focus back', async () => {
  await userEvent.click(pencil());
  await userEvent.clear(box());
  await userEvent.type(box(), ' Grymlin{Enter}');
  expect(save.mock.calls).toEqual([['Grym']]);
  expect(document.activeElement).toBe(pencil());
});

it('saves when the focus leaves', async () => {
  await userEvent.click(pencil());
  fireEvent.change(box(), { target: { value: 'Bo' } });
  fireEvent.blur(box());
  expect(save.mock.calls).toEqual([['Bo']]);
});

it('Escape and the same name save nothing', async () => {
  for (const keys of ['Bo{Escape}', 'Ada{Enter}']) {
    await userEvent.click(pencil());
    await userEvent.type(box(), keys, { initialSelectionStart: 0, initialSelectionEnd: 3 });
    expect(screen.queryByRole('textbox')).toBeNull();
  }
  expect(save).not.toHaveBeenCalled();
});
