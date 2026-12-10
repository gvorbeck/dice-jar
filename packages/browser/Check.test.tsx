// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Check } from './Check';

afterEach(cleanup);

describe('Check', () => {
  it('is a checkbox named by its children, with the BEM classes and data-selected', () => {
    render(
      <Check selected onChange={() => {}}>
        Torch
      </Check>,
    );
    const box = screen.getByRole('checkbox', { name: 'Torch' });
    const label = box.closest('label');
    expect(label?.classList.contains('choice')).toBe(true);
    expect(label?.querySelector('.choice__mark')).toBeTruthy();
    expect(label?.hasAttribute('data-selected')).toBe(true);
  });

  it('calls onChange with the new value', async () => {
    const onChange = vi.fn();
    render(
      <Check selected={false} onChange={onChange}>
        Torch
      </Check>,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'Torch' }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('does nothing when disabled', async () => {
    const onChange = vi.fn();
    render(
      <Check selected={false} disabled onChange={onChange}>
        Torch
      </Check>,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'Torch' }), { pointerEventsCheck: 0 });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox').hasAttribute('disabled')).toBe(true);
  });

  it('puts the id on the input', () => {
    render(
      <Check selected={false} id="opt-1" onChange={() => {}}>
        Torch
      </Check>,
    );
    expect(screen.getByRole('checkbox').id).toBe('opt-1');
  });
});
