// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NumField } from '@dice-jar/browser';
import { useSheetEdits } from './useSheetEdits';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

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

// The sheets of some apps save from an effect, so the commit must be rendered before the page's own listeners run.
it.each(['pagehide', 'popstate'])('saves a typed number of an edited sheet on %s', async (event) => {
  const write = vi.fn(() => Promise.resolve());
  const Sheet = () => {
    const { value, up } = useSheetEdits({ hp: 12 }, write, 'sheet');
    return <NumField label="HP" value={value.hp} max={99} onChange={(hp) => up((d) => void (d.hp = hp))} />;
  };
  const { unmount } = render(<Sheet />);
  const input = screen.getByLabelText('HP');
  act(() => input.focus());
  fireEvent.change(input, { target: { value: '4' } });
  // Outside `act`, as a browser fires it: nothing renders unless the listener renders it.
  window.dispatchEvent(new Event(event));
  // Back leaves the page at once; a hidden or closed page flushes what waits.
  if (event === 'popstate') act(() => unmount());
  // The write starts one microtask later, far sooner than the delay that would hide a number that did not queue.
  await Promise.resolve();
  expect(write).toHaveBeenCalledWith({ hp: 4 });
});
