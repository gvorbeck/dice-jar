import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import EditableValue from './EditableValue';

const edit = (to: string) => {
  fireEvent.click(screen.getByRole('button', { name: /^\d+ HP \(click to edit\)$/ }));
  const input = screen.getByRole('textbox', { name: 'HP' });
  fireEvent.change(input, { target: { value: to } });
  fireEvent.blur(input);
};

describe('EditableValue', () => {
  it('saves a value typed again after another device changed it', async () => {
    const onChange = vi.fn();
    const ui = (value: number) => <EditableValue value={value} onChange={onChange} editable ariaLabel="HP" />;
    const { rerender } = render(ui(5));

    edit('10');
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(10));
    rerender(ui(10));
    rerender(ui(8)); // changed elsewhere
    onChange.mockClear();

    edit('10');
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(10));
  });

  it('keeps the typed text while the box is open, when the value changes elsewhere', () => {
    const onChange = vi.fn();
    const ui = (value: number) => <EditableValue value={value} onChange={onChange} editable ariaLabel="HP" />;
    const { rerender } = render(ui(5));
    fireEvent.click(screen.getByRole('button', { name: /click to edit/ }));
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'HP' });
    fireEvent.change(input, { target: { value: '12' } });
    rerender(ui(8));
    expect(input.value).toBe('12');
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith(12);
  });

  it('takes a part of a coin with `decimals`, for the caller to change into smaller coins', () => {
    const onChange = vi.fn();
    render(<EditableValue value={5} onChange={onChange} editable decimals ariaLabel="HP" />);
    edit('1.5');
    expect(onChange).toHaveBeenCalledWith(1.5);
  });

  // A paste over the whole text is saved at once, while the box is open.
  it('closes the box after a part of a coin, which the caller turns into other coins', () => {
    const onChange = vi.fn();
    render(<EditableValue value={10} onChange={onChange} editable decimals ariaLabel="HP" />);
    fireEvent.click(screen.getByRole('button', { name: /click to edit/ }));
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'HP' });
    act(() => input.focus());
    // Typed first: the typed number must not be saved over the pasted one as the box goes away.
    fireEvent.change(input, { target: { value: '12' } });
    input.setSelectionRange(0, input.value.length);
    fireEvent.paste(input, { clipboardData: { getData: () => '1.5' } });
    expect(onChange.mock.calls).toEqual([[1.5]]);
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
