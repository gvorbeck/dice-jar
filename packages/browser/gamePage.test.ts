// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { rollTime, useFocusAfterRemoval, useSlow } from './gamePage';

afterEach(() => vi.useRealTimers());

describe('useSlow', () => {
  it('turns on after 10 seconds, and starts over for another key', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ k }) => useSlow(k), { initialProps: { k: 'a' } });
    act(() => void vi.advanceTimersByTime(9_999));
    expect(result.current).toBe(false);
    act(() => void vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
    rerender({ k: 'b' });
    expect(result.current).toBe(false);
  });
});

describe('useFocusAfterRemoval', () => {
  it('focuses the target once the removed row is gone, and only then', () => {
    const { result, rerender } = renderHook(({ list }) => useFocusAfterRemoval(list), {
      initialProps: { list: [{ id: 'a' }, { id: 'b' }] },
    });
    const button = document.body.appendChild(document.createElement('button'));
    result.current.target.current = button;
    rerender({ list: [{ id: 'a' }] }); // someone else's removal
    expect(document.activeElement).not.toBe(button);
    result.current.removing('a');
    rerender({ list: [{ id: 'a' }, { id: 'c' }] });
    expect(document.activeElement).not.toBe(button);
    rerender({ list: [{ id: 'c' }] });
    expect(document.activeElement).toBe(button);
  });
});

it('rollTime reads in the reader’s time zone, 24-hour', () =>
  expect(rollTime(new Date(2026, 10, 30, 23, 5).getTime())).toMatch(/30.*23:05/));
