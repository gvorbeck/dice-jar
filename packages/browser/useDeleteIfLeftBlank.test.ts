// @vitest-environment jsdom
import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useDeleteIfLeftBlank } from './useDeleteIfLeftBlank';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const blank = (s: string) => !s;

it('deletes a sheet that is still blank when the page closes, after a tick', () => {
  const remove = vi.fn(() => Promise.resolve());
  const { unmount } = renderHook(() => useDeleteIfLeftBlank('', blank, remove));
  unmount();
  expect(remove).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(remove).toHaveBeenCalledOnce();
});

it('keeps a sheet that was filled in before the page closed', () => {
  const remove = vi.fn(() => Promise.resolve());
  const { rerender, unmount } = renderHook(({ v }) => useDeleteIfLeftBlank(v, blank, remove), { initialProps: { v: '' } });
  rerender({ v: 'Okafor' });
  unmount();
  vi.runAllTimers();
  expect(remove).not.toHaveBeenCalled();
});

it("ignores StrictMode's dev-only unmount and remount", () => {
  const remove = vi.fn(() => Promise.resolve());
  const { unmount } = renderHook(() => useDeleteIfLeftBlank('', blank, remove), { wrapper: StrictMode });
  vi.runAllTimers();
  expect(remove).not.toHaveBeenCalled();
  unmount();
  vi.runAllTimers();
  expect(remove).toHaveBeenCalledOnce();
});
