// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Counter } from './Counter';

afterEach(cleanup);

const show = (props: Partial<Parameters<typeof Counter>[0]> = {}) => {
  const onChange = vi.fn();
  render(<Counter label="HP" value={5} max={10} onChange={onChange} {...props} />);
  return onChange;
};

describe('Counter', () => {
  it('is a group named by its label, with the BEM classes and the value', () => {
    show({ className: 'extra', warn: true });
    const group = screen.getByRole('group', { name: 'HP' });
    expect(group.className).toBe('counter extra');
    expect(group.querySelector('.counter__label')?.textContent).toBe('HP');
    const value = group.querySelector('output.counter__value');
    expect(value?.textContent).toBe('5');
    expect(value?.hasAttribute('data-warn')).toBe(true);
    expect(screen.getByRole('button', { name: 'Decrease HP' }).classList.contains('counter__minus')).toBe(true);
    expect(screen.getByRole('button', { name: 'Increase HP' }).classList.contains('counter__plus')).toBe(true);
    expect(group.hasAttribute('data-noted')).toBe(false);
  });

  it('steps by `step` and calls onChange', async () => {
    const onChange = show({ step: 2 });
    await userEvent.click(screen.getByRole('button', { name: 'Increase HP' }));
    await userEvent.click(screen.getByRole('button', { name: 'Decrease HP' }));
    expect(onChange.mock.calls).toEqual([[7], [3]]);
  });

  it('clamps a step that would pass a limit', async () => {
    const onChange = show({ value: 9, step: 5 });
    await userEvent.click(screen.getByRole('button', { name: 'Increase HP' }));
    expect(onChange).toHaveBeenCalledWith(10);
  });

  it('disables − at min (0 unless given) and + at max', () => {
    show({ value: 0 });
    expect(screen.getByRole('button', { name: 'Decrease HP' }).hasAttribute('disabled')).toBe(true);
    cleanup();
    show({ value: 10 });
    expect(screen.getByRole('button', { name: 'Increase HP' }).hasAttribute('disabled')).toBe(true);
    cleanup();
    show({ value: 0, min: -1 });
    expect(screen.getByRole('button', { name: 'Decrease HP' }).hasAttribute('disabled')).toBe(false);
  });

  it('has no upper limit without max', async () => {
    const onChange = vi.fn();
    render(<Counter label="HP" value={500} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Increase HP' }));
    expect(onChange).toHaveBeenCalledWith(501);
  });

  it('announces the note with the group', () => {
    show({ note: 'of 10' });
    const group = screen.getByRole('group', { name: 'HP' });
    expect(group.hasAttribute('data-noted')).toBe(true);
    expect(document.getElementById(group.getAttribute('aria-describedby') ?? '')?.textContent).toBe('of 10');
  });

  it('writes "value / max" with showMax', () => {
    show({ showMax: true });
    expect(screen.getByRole('group').querySelector('output')?.textContent).toBe('5 / 10');
  });

  it('makes the label a roll button with onRoll', async () => {
    const onRoll = vi.fn();
    show({ onRoll });
    await userEvent.click(screen.getByRole('button', { name: 'HP' }));
    expect(onRoll).toHaveBeenCalledTimes(1);
  });
});
