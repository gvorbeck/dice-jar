import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { addToastSpy, toastModuleMock } from '@/test/toastMock';
import { useCrewSave } from '../useCrewSave';

// Placeholder keys — the real ones are animal-type ids from the Ranger playbook.
const PATCH = { animalTypeCustom: { 'type-a': 'first' } };

vi.mock('@dice-jar/browser/toast', () => toastModuleMock());

// The toast is mocked, so fake timers are safe here — advance them explicitly instead of polling with waitFor.
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('useCrewSave — how a failed write reaches the caller', () => {
  it.each([
    ['a debounced write', async () => vi.advanceTimersByTimeAsync(1000)],
    ['a flushed write', async (flush: () => Promise<void>) => flush()],
  ])('says that %s failed', async (_, send) => {
    const onSave = vi.fn().mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useCrewSave(undefined, onSave));
    act(() => {
      result.current.saveDebounced(PATCH);
    });
    await act(async () => {
      await send(() => result.current.flushDebounce(PATCH));
    });
    expect(onSave).toHaveBeenCalledWith({ playbookFeatures: PATCH });
    expect(addToastSpy).toHaveBeenCalledWith('Failed to save.', 'error');
  });

  it('rejects saveImmediate without a message, so the caller can roll back first', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useCrewSave(undefined, onSave));
    const caught = vi.fn();
    await act(async () => {
      await result.current.saveImmediate(PATCH).catch(caught);
    });
    expect(caught).toHaveBeenCalled();
    expect(addToastSpy).not.toHaveBeenCalled();
  });

  it('resolves flushDebounce without writing when nothing is outstanding', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useCrewSave(undefined, onSave));

    await act(async () => {
      await result.current.flushDebounce(PATCH);
    });
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('useCrewSave — a waiting write when the panel goes away', () => {
  it.each([
    ['the panel closes', (unmount: () => void) => unmount()],
    ['the page is hidden', () => window.dispatchEvent(new Event('pagehide'))],
  ])('sends it when %s', async (_, leave) => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { result, unmount } = renderHook(() => useCrewSave(undefined, onSave));
    act(() => {
      result.current.saveDebounced(PATCH);
    });
    await act(async () => {
      leave(unmount);
    });
    expect(onSave).toHaveBeenCalledWith({ playbookFeatures: PATCH });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe('useCrewSave — a second field saved within the wait', () => {
  it.each(['saveDebounced', 'saveImmediate'] as const)('%s keeps the waiting field', async (second) => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useCrewSave(undefined, onSave));
    act(() => {
      result.current.saveDebounced({ crewHp: '3' });
    });
    await act(async () => {
      void result.current[second]({ crewArmor: '1' });
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(onSave).toHaveBeenCalledExactlyOnceWith({ playbookFeatures: { crewHp: '3', crewArmor: '1' } });
  });
});

describe('useCrewSave — a failed write', () => {
  const failOnce = () => vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
  const sent = (patch: object) => [{ playbookFeatures: patch }];
  const run = async (onSave: ReturnType<typeof failOnce>, steps: (save: ReturnType<typeof useCrewSave>) => Promise<void>) => {
    const { result } = renderHook(() => useCrewSave(undefined, onSave));
    await act(async () => {
      await steps(result.current);
      await vi.advanceTimersByTimeAsync(10_000);
    });
  };

  it('is sent again when nothing was rolled back', async () => {
    const onSave = failOnce();
    await run(onSave, async (save) => save.saveDebounced({ crewHp: '3' }));
    expect(onSave.mock.calls).toEqual([sent({ crewHp: '3' }), sent({ crewHp: '3' })]);
  });

  it('goes with the next field, which cancels the retry', async () => {
    const onSave = failOnce();
    await run(onSave, async (save) => {
      save.saveDebounced({ crewHp: '3' });
      await vi.advanceTimersByTimeAsync(1000);
      save.saveDebounced({ crewArmor: '1' });
    });
    expect(onSave.mock.lastCall).toEqual(sent({ crewHp: '3', crewArmor: '1' }));
  });

  it('is not sent again when the caller rolls it back, but the typed field with it is', async () => {
    const onSave = failOnce();
    await run(onSave, async (save) => {
      save.saveDebounced({ crewHp: '3' });
      await save.saveImmediate({ crewLoyalty: 2 }).catch(() => {});
    });
    expect(onSave.mock.calls).toEqual([sent({ crewHp: '3', crewLoyalty: 2 }), sent({ crewHp: '3' })]);
  });

  it('does not put an older value over a newer one when it sends the fields again', async () => {
    let fail!: (e: Error) => void;
    const onSave = vi
      .fn()
      .mockImplementationOnce(() => new Promise<void>((_, reject) => (fail = reject)))
      .mockResolvedValue(undefined);
    await run(onSave, async (save) => {
      save.saveDebounced({ crewHp: '3' });
      void save.saveImmediate({ crewLoyalty: 2 }).catch(() => {});
      await vi.advanceTimersByTimeAsync(0);
      save.saveDebounced({ crewHp: '4' });
      void save.flushDebounce({ crewHp: '4' });
      fail(new Error('offline'));
    });
    expect(onSave.mock.lastCall).toEqual(sent({ crewHp: '4' }));
  });
});
