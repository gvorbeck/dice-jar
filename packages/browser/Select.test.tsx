// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Select } from './Select';

afterEach(cleanup);

const options = [
  <option key="a" value="a">
    Alpha
  </option>,
  <option key="b" value="b">
    Beta
  </option>,
];

describe('Select', () => {
  it('is a select named by aria-label, with no wrapper, by default', () => {
    render(
      <Select label="Kind" value="a" onChange={() => {}}>
        {options}
      </Select>,
    );
    const select = screen.getByRole('combobox', { name: 'Kind' });
    expect(select.classList.contains('select__control')).toBe(true);
    expect(select.getAttribute('aria-label')).toBe('Kind');
    expect(select.closest('label')).toBeNull();
  });

  it('with visible, shows the label in a wrapping label and names the select by it', () => {
    render(
      <Select visible label="Kind" value="a" onChange={() => {}}>
        {options}
      </Select>,
    );
    const select = screen.getByRole('combobox', { name: 'Kind' });
    const wrapper = select.closest('label');
    expect(wrapper?.classList.contains('select')).toBe(true);
    expect(wrapper?.querySelector('.select__label')?.textContent).toBe('Kind');
    expect(select.hasAttribute('aria-label')).toBe(false);
  });

  it('adds the class to the select, also with visible', () => {
    render(
      <Select visible label="Kind" className="auto-width" value="a" onChange={() => {}}>
        {options}
      </Select>,
    );
    expect(screen.getByRole('combobox').className).toBe('select__control auto-width');
  });

  it('calls onChange with the chosen value as a string', async () => {
    const onChange = vi.fn();
    render(
      <Select label="Kind" value="a" onChange={onChange}>
        {options}
      </Select>,
    );
    await userEvent.selectOptions(screen.getByRole('combobox'), 'b');
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('can be disabled and takes a number value', () => {
    render(
      <Select label="Kind" value={2} disabled onChange={() => {}}>
        <option value={1}>One</option>
        <option value={2}>Two</option>
      </Select>,
    );
    const select = screen.getByRole('combobox') as HTMLSelectElement;
    expect(select.disabled).toBe(true);
    expect(select.value).toBe('2');
  });
});
