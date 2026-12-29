// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useWriteStatus } from './useWriteStatus';

const setup = () => renderHook(() => useWriteStatus('character')).result;
const refuse = (code?: string) => Promise.reject(Object.assign(new Error('denied'), { code }));

describe('useWriteStatus', () => {
  it('says so when a write fails, until one of the same kind goes through', async () => {
    const r = setup();
    expect(r.current.failed).toBe('');
    let ok: boolean | undefined;
    await act(async () => void (ok = await r.current.track('save', refuse())));
    expect(ok).toBe(false);
    expect(r.current.failed).toBe('Not saved: check your connection and reload.');
    await act(async () => void (await r.current.track('roll', Promise.resolve())));
    expect(r.current.failed).not.toBe('');
    await act(async () => void (ok = await r.current.track('save', Promise.resolve())));
    expect(ok).toBe(true);
    expect(r.current.failed).toBe('');
  });

  it('says the sheet was deleted when the server no longer has it', async () => {
    const r = setup();
    await act(async () => void (await r.current.track('save', refuse('not-found'))));
    expect(r.current.failed).toBe('Not saved: this character was deleted from the game.');
  });
});
