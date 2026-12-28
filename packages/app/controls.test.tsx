// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { ToastEntry, ToastProvider } from '@dice-jar/browser';
import { Action, Form, Items, Picks } from './controls';

afterEach(cleanup);
const press = (name: RegExp | string) => userEvent.click(screen.getByRole('button', { name }));

it('an action runs at once, or after a yes', async () => {
  const onPress = vi.fn();
  render(<Action onPress={onPress}>Rest</Action>);
  await press('Rest');
  expect(onPress).toHaveBeenCalledTimes(1);
  cleanup();
  render(
    <Action confirm="This cannot be undone." onPress={onPress}>
      Get better
    </Action>,
  );
  await press('Get better');
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('alertdialog').textContent).toContain('This cannot be undone.');
  await press('Yes');
  expect(onPress).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

it('Enter sends a form, and does nothing when the form is off', async () => {
  const onSubmit = vi.fn();
  const form = (off: string | false) => (
    <Form action="Add" off={off} onSubmit={onSubmit}>
      <input aria-label="Name" />
    </Form>
  );
  const { rerender, container } = render(form(false));
  await userEvent.type(screen.getByLabelText('Name'), 'Rope{Enter}');
  expect(onSubmit).toHaveBeenCalledTimes(1);
  rerender(form('Name an item'));
  container.querySelector('form')!.requestSubmit(); // a browser can send a form with a button that is off
  expect(onSubmit).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button').textContent).toContain('Name an item');
});

const KIN = [
  { value: 'elf', label: 'Elf' },
  { value: 'orc', label: 'Orc' },
  { value: 'imp', label: 'Imp', off: 'Taken' },
];

it('picks one, also when the stored value is not an option', async () => {
  const onChange = vi.fn();
  render(<Picks label="Kin" value="gone" options={KIN} onChange={onChange} />);
  expect(screen.queryByRole('radio', { checked: true })).toBeNull();
  await userEvent.click(screen.getByRole('radio', { name: /Orc/ }));
  expect(onChange).toHaveBeenCalledWith('orc');
});

it('picks some, up to the count', async () => {
  const Two = () => {
    const [value, setValue] = useState<string[]>([]);
    return <Picks label="Gifts" count={1} value={value} options={KIN} onChange={setValue} />;
  };
  render(<Two />);
  const box = (name: RegExp) => screen.getByRole<HTMLInputElement>('checkbox', { name });
  expect(box(/Imp/).disabled).toBe(true);
  await userEvent.click(box(/Elf/));
  expect([box(/Elf/).checked, box(/Orc/).disabled]).toEqual([true, true]);
  await userEvent.click(box(/Elf/));
  expect([box(/Elf/).checked, box(/Orc/).disabled]).toEqual([false, false]);
});

it('removes the item of the row, and Undo puts it back in its place', async () => {
  const Pack = () => {
    const [items, setItems] = useState(['Rope', 'Rope', 'Torch']);
    return (
      <Items label="Pack" items={items} name={(i) => i} update={setItems}>
        {(_, index) => <i>{index}</i>}
      </Items>
    );
  };
  render(
    <ToastProvider Entry={ToastEntry}>
      <Pack />
    </ToastProvider>,
  );
  const names = () => [...document.querySelectorAll('.item__name')].map((e) => e.textContent);
  await userEvent.click(screen.getAllByRole('button', { name: 'Remove Rope' })[1]!);
  expect(names()).toEqual(['Rope', 'Torch']);
  expect(document.activeElement).toBe(screen.getByRole('list', { name: 'Pack' }));
  await press('Undo');
  expect(names()).toEqual(['Rope', 'Rope', 'Torch']);
});

it('a remove changes nothing when the row is gone from the current list', async () => {
  const update = vi.fn();
  render(
    <ToastProvider Entry={ToastEntry}>
      <Items label="Pack" items={['Rope', 'Torch']} name={(i) => i} update={update}>
        {() => null}
      </Items>
    </ToastProvider>,
  );
  await press('Remove Torch');
  expect(update.mock.calls[0]![0](['Rope'])).toEqual(['Rope']);
});

it('a row with an ID keeps the focus while its name changes', async () => {
  const People = () => {
    const [items, setItems] = useState([{ id: 'a', name: 'Bryn' }]);
    return (
      <Items label="People" items={items} name={(i) => i.name} update={setItems}>
        {(i) => <input aria-label="Name" value={i.name} onChange={(e) => setItems([{ ...i, name: e.target.value }])} />}
      </Items>
    );
  };
  render(
    <ToastProvider Entry={ToastEntry}>
      <People />
    </ToastProvider>,
  );
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'ach');
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('Brynach');
});
