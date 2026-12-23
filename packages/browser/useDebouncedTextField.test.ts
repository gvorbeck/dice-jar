// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedTextField } from './useDebouncedTextField';

afterEach(() => vi.useRealTimers());

describe('useDebouncedTextField', () => {
  it('shows typing at once, saves after the delay, and saves at once on blur', async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useDebouncedTextField('', save, 500));

    act(() => result.current.onChange('a'));
    expect(result.current.value).toBe('a');
    expect(save).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(500));
    expect(save).toHaveBeenCalledWith('a');

    act(() => result.current.onChange('ab'));
    await act(async () => result.current.onBlur());
    expect(save).toHaveBeenLastCalledWith('ab');
  });

  // A blur with no typing must not write: it could put an old value over one another player saved.
  it('saves nothing when the field is left untouched', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useDebouncedTextField('old', save));
    await act(async () => result.current.onBlur());
    expect(save).not.toHaveBeenCalled();
  });

  it('takes a new value from the server when nothing is waiting to save', () => {
    const { result, rerender } = renderHook(({ v }) => useDebouncedTextField(v, vi.fn().mockResolvedValue(undefined)), {
      initialProps: { v: 'old' },
    });
    rerender({ v: 'new' });
    expect(result.current.value).toBe('new');
  });

  it('keeps newer typing when the echo of an older save arrives', async () => {
    vi.useFakeTimers();
    let finish = () => {};
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { result, rerender } = renderHook(({ v }) => useDebouncedTextField(v, save, 100), { initialProps: { v: '' } });

    act(() => result.current.onChange('abc'));
    await act(async () => vi.advanceTimersByTime(100)); // save('abc') is in flight
    act(() => result.current.onChange('abcd')); // newer typing, still on the timer
    rerender({ v: 'abc' }); // the echo of the older save
    await act(async () => finish()); // the older save settles
    rerender({ v: 'abc' });

    expect(result.current.value).toBe('abcd');
  });
});
