// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useOlderPages } from './useOlderPages';

type Entry = { id: string; createdAt: number };
const entries = (from: number, to: number): Entry[] =>
  Array.from({ length: from - to + 1 }, (_, i) => ({ id: `e${from - i}`, createdAt: from - i })); // newest first

it('shows the live newest entries until older pages are asked for', () => {
  const live = entries(60, 11);
  const { result } = renderHook(() => useOlderPages(live, vi.fn()));
  expect(result.current.list).toEqual(live);
  expect(result.current.done).toBe(false);
});

it('has nothing older when the live window is not full', () => {
  const { result } = renderHook(() => useOlderPages(entries(5, 1), vi.fn()));
  expect(result.current.done).toBe(true);
});

it('loads the page before the oldest entry it shows, and stops when a page is short', async () => {
  const load = vi.fn().mockResolvedValueOnce(entries(10, 1));
  const { result } = renderHook(() => useOlderPages(entries(60, 11), load));
  await act(() => result.current.more());
  expect(load).toHaveBeenCalledWith(11);
  expect(result.current.list.map((e) => e.createdAt)).toEqual(entries(60, 1).map((e) => e.createdAt));
  expect(result.current.done).toBe(true);
});

it('keeps an entry that a new one pushes out of the live window once older pages are shown', async () => {
  const load = vi.fn().mockResolvedValueOnce(entries(10, 1));
  const { result, rerender } = renderHook(({ live }) => useOlderPages(live, load), { initialProps: { live: entries(60, 11) } });
  await act(() => result.current.more());
  rerender({ live: entries(61, 12) });
  expect(result.current.list.map((e) => e.createdAt)).toEqual(entries(61, 1).map((e) => e.createdAt));
});

it('shows the live copy of an entry that changed after it was paged', async () => {
  const load = vi.fn().mockResolvedValueOnce([]);
  const { result, rerender } = renderHook(({ live }) => useOlderPages(live, load), { initialProps: { live: entries(60, 11) } });
  await act(() => result.current.more());
  const edited = entries(60, 11).map((e) => (e.id === 'e20' ? { ...e, note: 'edited' } : e));
  rerender({ live: edited });
  expect(result.current.list.find((e) => e.id === 'e20')).toEqual({ id: 'e20', createdAt: 20, note: 'edited' });
});
