// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePreload } from './usePreload';

const online = (value: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value);
afterEach(() => vi.restoreAllMocks());

describe('usePreload', () => {
  it('fetches the files at the start', () => {
    online(true);
    const load = vi.fn(() => Promise.resolve());
    renderHook(() => usePreload(load));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('waits for a connection, because a file that fails to load stays failed for the whole visit', () => {
    const state = online(false);
    const load = vi.fn(() => Promise.resolve());
    const { unmount } = renderHook(() => usePreload(load));
    expect(load).not.toHaveBeenCalled();
    state.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    expect(load).toHaveBeenCalledTimes(1);
    unmount();
    window.dispatchEvent(new Event('online'));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('only warns when a file does not load', async () => {
    online(true);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderHook(() => usePreload(() => Promise.reject(new Error('no'))));
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
  });
});
