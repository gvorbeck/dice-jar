// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Choice, RadioGroup } from './Choice';

afterEach(cleanup);

const group = (onChange = vi.fn(), disabled = false) =>
  render(
    <RadioGroup aria-label="Class" value="marine" onChange={onChange}>
      <Choice value="marine">Marine</Choice>
      <Choice value="android" disabled={disabled}>
        Android
      </Choice>
    </RadioGroup>,
  );

describe('Choice', () => {
  it('is a radio named by its children, with the BEM classes and data-selected', () => {
    group();
    const radio = screen.getByRole('radio', { name: 'Marine' });
    const label = radio.closest('label');
    expect(label?.classList.contains('choice')).toBe(true);
    expect(label?.classList.contains('choice--radio')).toBe(true);
    expect(label?.querySelector('.choice__mark')).toBeTruthy();
    expect(label?.hasAttribute('data-selected')).toBe(true);
  });

  it('gives its value to the group', async () => {
    const onChange = vi.fn();
    group(onChange);
    await userEvent.click(screen.getByRole('radio', { name: 'Android' }));
    expect(onChange).toHaveBeenCalledWith('android');
  });

  it('does nothing when disabled', async () => {
    const onChange = vi.fn();
    group(onChange, true);
    await userEvent.click(screen.getByRole('radio', { name: 'Android' }), { pointerEventsCheck: 0 });
    expect(onChange).not.toHaveBeenCalled();
  });
});
