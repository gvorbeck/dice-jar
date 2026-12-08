// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { Field, NumField } from './Field';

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
  expect(input.required).toBe(true);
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
