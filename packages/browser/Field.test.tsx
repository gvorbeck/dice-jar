// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Input } from 'react-aria-components';
import { afterEach, expect, it, vi } from 'vitest';
import { createRef } from 'react';
import { Field, NumField } from './Field';
import { useSheetEdits } from './useSheetEdits';

afterEach(cleanup);

it('labels a one-line input and passes typing to onChange', () => {
  const onChange = vi.fn();
  render(<Field label="Name" value="Ann" onChange={onChange} className="wide" />);
  const input = screen.getByLabelText('Name') as HTMLInputElement;
  expect(input.value).toBe('Ann');
  expect(input.closest('.field')?.className).toBe('field wide');
  fireEvent.change(input, { target: { value: 'Anna' } });
  expect(onChange).toHaveBeenCalledWith('Anna');
});

it('makes a text area with `area` and limits the length with `max`', () => {
  render(<Field label="Notes" area value="" onChange={() => {}} max={5} rows={3} />);
  const area = screen.getByLabelText('Notes') as HTMLTextAreaElement;
  expect(area.tagName).toBe('TEXTAREA');
  expect(area.maxLength).toBe(5);
  expect(area.rows).toBe(3);
});

it('reads the hint with the control and shows an error as invalid', () => {
  const { rerender } = render(<Field label="Dice" hint="e.g. 2d6" value="" onChange={() => {}} />);
  const input = screen.getByLabelText('Dice');
  expect(input.getAttribute('aria-describedby')).toBeTruthy();
  expect(document.querySelector('.field__hint')?.textContent).toBe('e.g. 2d6');
  expect(input.hasAttribute('aria-invalid')).toBe(false);
  rerender(<Field label="Dice" error="Not a roll" value="x" onChange={() => {}} />);
  expect(screen.getByLabelText('Dice').getAttribute('aria-invalid')).toBe('true');
  expect(document.querySelector('.field__error')?.textContent).toBe('Not a roll');
  expect(document.querySelector('.field')?.hasAttribute('data-invalid')).toBe(true);
});

it('puts the slot beside the input, in a control row', () => {
  render(<Field label="Name" value="" onChange={() => {}} slot={<button type="button">Roll</button>} />);
  const row = screen.getByRole('button', { name: 'Roll' }).parentElement;
  expect(row?.className).toBe('field__control');
  expect(row?.querySelector('input')).toBeTruthy();
});

it('has no control row without a slot', () => {
  render(<Field label="Name" value="" onChange={() => {}} />);
  expect(document.querySelector('.field__control')).toBeNull();
});

it('passes a number, clamps it to min and max, and ignores an empty box', () => {
  const onChange = vi.fn();
  render(<NumField label="Level" value={3} min={1} max={9} onChange={onChange} />);
  const input = screen.getByLabelText('Level') as HTMLInputElement;
  fireEvent.change(input, { target: { value: '7' } });
  fireEvent.blur(input);
  expect(onChange).toHaveBeenLastCalledWith(7);
  onChange.mockClear();
  fireEvent.change(input, { target: { value: '' } });
  fireEvent.blur(input);
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: '40' } });
  fireEvent.blur(input);
  expect(onChange).toHaveBeenLastCalledWith(9);
});

it('takes whole numbers only, as the database rules do', () => {
  const onChange = vi.fn();
  render(<NumField label="XP" value={0} max={9999} onChange={onChange} />);
  const input = screen.getByLabelText('XP') as HTMLInputElement;
  fireEvent.change(input, { target: { value: '1.5' } });
  fireEvent.blur(input);
  expect(onChange).toHaveBeenLastCalledWith(2);
});

it('passes id, aria-describedby, name, disabled and required to the input', () => {
  render(
    <>
      <p id="extra">Extra help</p>
      <Field label="Code" id="code" aria-describedby="extra" name="code" disabled required value="" onChange={() => {}} />
    </>,
  );
  const input = screen.getByLabelText(/Code/) as HTMLInputElement;
  expect(input.id).toBe('code');
  expect(input.getAttribute('aria-describedby')).toContain('extra');
  expect(input.name).toBe('code');
  expect(input.disabled).toBe(true);
  expect(input.getAttribute('aria-required')).toBe('true');
  expect(input.required).toBe(false); // the page's own checks decide, not the browser's bubble
});

it('passes other props to the input: placeholder, inputMode, autoComplete and the focus and key handlers', () => {
  const onBlur = vi.fn();
  const onKeyDown = vi.fn();
  render(
    <Field
      label="Code"
      placeholder="abc"
      inputMode="numeric"
      autoComplete="off"
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      value=""
      onChange={() => {}}
    />,
  );
  const input = screen.getByLabelText('Code') as HTMLInputElement;
  expect(input.placeholder).toBe('abc');
  expect(input.inputMode).toBe('numeric');
  expect(input.autocomplete).toBe('off');
  fireEvent.keyDown(input, { key: 'a' });
  fireEvent.blur(input);
  expect(onKeyDown).toHaveBeenCalled();
  expect(onBlur).toHaveBeenCalled();
});

it('gives the input to inputRef', () => {
  const ref = createRef<HTMLInputElement>();
  render(<Field label="Code" inputRef={ref} value="" onChange={() => {}} />);
  expect(ref.current).toBe(screen.getByLabelText('Code'));
});

it('passes the text-area props too', () => {
  const onKeyDown = vi.fn();
  render(<Field label="Notes" area placeholder="hi" onKeyDown={onKeyDown} value="" onChange={() => {}} />);
  const area = screen.getByLabelText('Notes') as HTMLTextAreaElement;
  expect(area.placeholder).toBe('hi');
  fireEvent.keyDown(area, { key: 'Enter' });
  expect(onKeyDown).toHaveBeenCalled();
});

it('takes an aria-label in place of a visible label', () => {
  render(<Field aria-label="Search" value="" onChange={() => {}} />);
  expect(screen.getByLabelText('Search')).toBeTruthy();
  expect(document.querySelector('.field__label')).toBeNull();
});

it('marks a field with `error` true as invalid and draws no error text', () => {
  render(<Field label="Code" error value="" onChange={() => {}} />);
  expect(screen.getByLabelText('Code').getAttribute('aria-invalid')).toBe('true');
  expect(document.querySelector('.field__error')).toBeNull();
});

it('shows a clear button only while there is text, and the button clears it and returns focus', () => {
  const onChange = vi.fn();
  const { rerender } = render(<Field label="Name" value="" clearable="x" onChange={onChange} />);
  expect(screen.queryByRole('button', { name: 'Clear input' })).toBeNull();
  rerender(<Field label="Name" value="Bo" clearable="x" onChange={onChange} />);
  const input = screen.getByLabelText('Name');
  expect(input.hasAttribute('data-clearable')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Clear input' }));
  expect(onChange).toHaveBeenCalledWith('');
  expect(document.activeElement).toBe(input);
});

it('keeps the same input element when the clear button appears', () => {
  const { rerender } = render(<Field label="Name" value="" clearable="x" onChange={() => {}} />);
  const input = screen.getByLabelText('Name');
  rerender(<Field label="Name" value="B" clearable="x" onChange={() => {}} />);
  expect(screen.getByLabelText('Name')).toBe(input);
});

it('clears on Escape when clearable, after the caller handler runs', () => {
  const onChange = vi.fn();
  const onKeyDown = vi.fn();
  render(<Field label="Name" value="Bo" clearable="x" onKeyDown={onKeyDown} onChange={onChange} />);
  fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Escape' });
  expect(onKeyDown).toHaveBeenCalled();
  expect(onChange).toHaveBeenCalledWith('');
});

it('has no clear button when disabled', () => {
  render(<Field label="Name" value="Bo" clearable="x" disabled onChange={() => {}} />);
  expect(screen.queryByRole('button', { name: 'Clear input' })).toBeNull();
});

it('puts the label, hint and error around a React Aria Input passed as children', () => {
  render(
    <Field label="Level" hint="1 to 9" error="Too high">
      <Input type="number" />
    </Field>,
  );
  const input = screen.getByLabelText('Level');
  expect(input.getAttribute('type')).toBe('number');
  expect(input.getAttribute('aria-describedby')).toBeTruthy();
});

it('keeps a fraction with `decimals`', () => {
  const onChange = vi.fn();
  render(<NumField label="Weight" value={0} decimals onChange={onChange} />);
  const input = screen.getByLabelText('Weight');
  fireEvent.change(input, { target: { value: '1.25' } });
  fireEvent.blur(input);
  expect(onChange).toHaveBeenLastCalledWith(1.25);
});

it('takes a name, a class and a size for a box with no visible label', () => {
  const onKeyDown = vi.fn();
  const inputRef = createRef<HTMLInputElement>();
  const box = { inputClassName: 'hp', size: 'sm' as const, inputRef, onKeyDown };
  render(<NumField value={3} aria-label="Hit points" onChange={vi.fn()} {...box} />);
  const input = screen.getByRole('textbox', { name: 'Hit points' });
  expect(input).toBe(inputRef.current);
  expect(input.getAttribute('data-size')).toBe('sm');
  expect(input.className).toBe('hp');
  expect(input.parentElement?.className).toBe('field field--bare');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onKeyDown).toHaveBeenCalled();
});

it.each([
  ['the page is hidden', () => window.dispatchEvent(new Event('pagehide'))],
  ['the box goes away', (unmount: () => void) => unmount()],
])('keeps a typed number when %s before the box loses focus', (_, leave) => {
  const onChange = vi.fn();
  const { unmount } = render(<NumField label="HP" value={12} onChange={onChange} />);
  const input = screen.getByLabelText('HP');
  act(() => input.focus());
  fireEvent.change(input, { target: { value: '4' } });
  act(() => void leave(unmount));
  expect(onChange).toHaveBeenCalledWith(4);
});

// The sheets of some apps save from an effect, so the commit must be rendered before the page's own listeners run.
it.each(['pagehide', 'popstate'])('saves a typed number of an edited sheet on %s', async (event) => {
  const write = vi.fn(() => Promise.resolve());
  const Sheet = () => {
    const { value, up } = useSheetEdits({ hp: 12 }, write, 'sheet');
    return <NumField label="HP" value={value.hp} max={99} onChange={(hp) => up((d) => void (d.hp = hp))} />;
  };
  const { unmount } = render(<Sheet />);
  const input = screen.getByLabelText('HP');
  act(() => input.focus());
  fireEvent.change(input, { target: { value: '4' } });
  // Outside `act`, as a browser fires it: nothing renders unless the listener renders it.
  window.dispatchEvent(new Event(event));
  // Back leaves the page at once; a hidden or closed page flushes what waits.
  if (event === 'popstate') act(() => unmount());
  // The write starts one microtask later, far sooner than the delay that would hide a number that did not queue.
  await Promise.resolve();
  expect(write).toHaveBeenCalledWith({ hp: 4 });
});

// A button that waits for the number is off while the box has focus, and the first press on it would be lost.
it('NumField `asTyped` also reports a number in range while it is typed', () => {
  const onChange = vi.fn();
  render(<NumField label="Score" value={undefined} min={3} max={18} asTyped onChange={onChange} />);
  const input = screen.getByLabelText('Score');
  act(() => input.focus());
  fireEvent.input(input, { target: { value: '1' } });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.input(input, { target: { value: '15' } });
  expect(onChange).toHaveBeenCalledWith(15);
});

// A group separator put in while the player types would stop the next digits from being read.
it('NumField `asTyped` shows no group separator', () => {
  render(<NumField label="Silver" value={1000} asTyped onChange={vi.fn()} />);
  expect(screen.getByLabelText<HTMLInputElement>('Silver').value).toBe('1000');
});

// A button must not act on a number that is no longer in the box.
it('NumField `asTyped` reports 0 for an emptied box that allows 0', () => {
  const onChange = vi.fn();
  render(<NumField label="Damage" value={5} asTyped onChange={onChange} />);
  const input = screen.getByLabelText('Damage');
  act(() => input.focus());
  fireEvent.input(input, { target: { value: '' } });
  expect(onChange).toHaveBeenCalledWith(0);
});
