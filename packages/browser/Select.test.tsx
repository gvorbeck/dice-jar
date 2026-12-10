// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Select } from './Select';

afterEach(cleanup);

const options = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta', disabled: true },
  { value: 'c', label: 'Gamma' },
];

describe('Select', () => {
  it('is a select named by aria-label, with no label element, by default', () => {
    render(<Select label="Kind" value="a" onChange={() => {}} options={options} />);
    const select = screen.getByRole('combobox', { name: 'Kind' });
    expect(select.classList.contains('select__input')).toBe(true);
    expect(select.closest('.select__control')).toBeTruthy();
    expect(select.closest('.select')).toBeTruthy();
    expect(document.querySelector('label')).toBeNull();
  });

  it('with visible, shows a label tied to the select, and a star when required', () => {
    render(<Select visible required label="Kind" value="a" onChange={() => {}} options={options} />);
    const select = screen.getByRole('combobox', { name: /Kind/ });
    expect(select.hasAttribute('aria-label')).toBe(false);
    expect(select.hasAttribute('required')).toBe(true);
    const label = document.querySelector('label.select__label');
    expect(label?.getAttribute('for')).toBe(select.id);
    expect(label?.querySelector('.select__required')?.textContent).toBe('*');
  });

  it('uses the id it is given', () => {
    render(<Select id="mine" label="Kind" value="a" onChange={() => {}} options={options} />);
    expect(screen.getByRole('combobox').id).toBe('mine');
  });

  it('adds the class to the select', () => {
    render(<Select label="Kind" className="auto-width" value="a" onChange={() => {}} options={options} />);
    expect(screen.getByRole('combobox').className).toBe('select__input auto-width');
  });

  it('calls onChange with the chosen value', async () => {
    const onChange = vi.fn();
    render(<Select label="Kind" value="a" onChange={onChange} options={options} />);
    await userEvent.selectOptions(screen.getByRole('combobox'), 'c');
    expect(onChange).toHaveBeenCalledWith('c');
  });

  it('draws disabled options and a disabled select', () => {
    render(<Select disabled label="Kind" value="a" onChange={() => {}} options={options} />);
    const select = screen.getByRole('combobox') as HTMLSelectElement;
    expect(select.disabled).toBe(true);
    expect((screen.getByRole('option', { name: 'Beta' }) as HTMLOptionElement).disabled).toBe(true);
  });

  it('shows a placeholder option while nothing is chosen', () => {
    render(<Select label="Kind" value="" placeholder="Pick one" onChange={() => {}} options={options} />);
    const select = screen.getByRole('combobox') as HTMLSelectElement;
    expect(select.hasAttribute('data-placeholder')).toBe(true);
    expect(select.value).toBe('');
    const first = select.options[0]!;
    expect([first.textContent, first.disabled]).toEqual(['Pick one', true]);
  });

  it('has no data-placeholder once a value is chosen', () => {
    render(<Select label="Kind" value="a" placeholder="Pick one" onChange={() => {}} options={options} />);
    expect(screen.getByRole('combobox').hasAttribute('data-placeholder')).toBe(false);
  });

  it('draws groups as optgroups', () => {
    render(
      <Select
        label="Kind"
        value="a"
        onChange={() => {}}
        groups={[
          { label: 'First', options: [{ value: 'a', label: 'Alpha' }] },
          { label: 'Second', options: [{ value: 'c', label: 'Gamma' }] },
        ]}
      />,
    );
    expect([...document.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['First', 'Second']);
  });

  it('reads the hint and the given description with the select', () => {
    render(<Select label="Kind" value="a" aria-describedby="extra" hint="Pick the kind." onChange={() => {}} options={options} />);
    const select = screen.getByRole('combobox');
    const ids = (select.getAttribute('aria-describedby') ?? '').split(' ');
    expect(ids[0]).toBe('extra');
    expect(document.getElementById(ids[1]!)?.textContent).toBe('Pick the kind.');
    expect(document.getElementById(ids[1]!)?.classList.contains('select__hint')).toBe(true);
  });
});
