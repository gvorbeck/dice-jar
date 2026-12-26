// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSheetEdits } from './useSheetEdits';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const setup = (write: (v: { n: number }) => Promise<void>) => renderHook(() => useSheetEdits({ n: 1 }, write, 'ship')).result;

describe('useSheetEdits', () => {
  it('edits a copy and writes it once it has been still for 600 ms, but never writes back what was loaded', async () => {
    const write = vi.fn(() => Promise.resolve());
    const r = setup(write);
    const loaded = r.current.value;
    await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
    expect(write).not.toHaveBeenCalled();
    act(() => r.current.up((d) => void (d.n = 2)));
    expect(loaded).toEqual({ n: 1 });
    expect(r.current.value).toEqual({ n: 2 });
    expect(r.current.saved).toBe('saving');
    await act(async () => void (await vi.advanceTimersByTimeAsync(599)));
    expect(write).not.toHaveBeenCalled();
    await act(async () => void (await vi.advanceTimersByTimeAsync(1)));
    expect(write).toHaveBeenCalledWith({ n: 2 });
    expect(r.current.saved).toBe('saved');
  });

  it('says saving while a newer write waits for its answer', async () => {
    const answers: (() => void)[] = [];
    const r = setup(() => new Promise<void>((res) => answers.push(res)));
    act(() => r.current.up((d) => void (d.n = 2)));
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    act(() => r.current.up((d) => void (d.n = 3)));
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    expect(answers).toHaveLength(2);
    await act(async () => answers[0]!());
    expect(r.current.saved).toBe('saving');
    await act(async () => answers[1]!());
    expect(r.current.saved).toBe('saved');
  });

  it('reports a failed write and clears the saved mark', async () => {
    const r = setup(() => Promise.reject(new Error('offline')));
    act(() => r.current.up((d) => void (d.n = 2)));
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    expect(r.current.failed).toBe('Not saved: check your connection and reload.');
    expect(r.current.saved).toBe('');
  });

  it('takes in what someone else saved, and writes only after the merge', async () => {
    const write = vi.fn(() => Promise.resolve());
    let remote!: (value: { n: number }, merge: (local: { n: number }) => { n: number }) => void;
    const stop = vi.fn();
    const watch = (on: typeof remote) => ((remote = on), stop);
    const { result, unmount } = renderHook(() => useSheetEdits({ n: 1 }, write, 'ship', watch));
    act(() => remote({ n: 5 }, () => ({ n: 5 })));
    expect(result.current.value).toEqual({ n: 5 });
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    expect(write).toHaveBeenLastCalledWith({ n: 5 });
    unmount();
    expect(stop).toHaveBeenCalled();
  });
});
