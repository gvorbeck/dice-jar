// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSaveState } from './useSaveState';
import { useWriteStatus } from './useWriteStatus';

const setup = () =>
  renderHook(() => {
    const { track } = useWriteStatus('character');
    return useSaveState(track);
  }).result;

/** A write whose server answer comes when the test says so. */
const answer = () => {
  let ok!: () => void, fail!: () => void;
  const write = new Promise<void>((res, rej) => ((ok = res), (fail = () => rej(new Error('offline')))));
  return { write, ok, fail };
};

describe('useSaveState', () => {
  it('says saved only once the newest write has its answer', async () => {
    const r = setup();
    expect(r.current.saved).toBe('');
    const first = answer(),
      second = answer();
    act(() => r.current.sent('a', first.write));
    act(() => r.current.sent('b', second.write));
    expect(r.current.saved).toBe('saving');
    await act(async () => first.ok());
    expect(r.current.saved).toBe('saving');
    await act(async () => second.ok());
    expect(r.current.saved).toBe('saved');
  });

  it('clears the mark when the newest write fails', async () => {
    const r = setup();
    const w = answer();
    act(() => r.current.sent('a', w.write));
    await act(async () => w.fail());
    expect(r.current.saved).toBe('');
  });
});
