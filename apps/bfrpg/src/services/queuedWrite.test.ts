import { afterEach, describe, expect, it, vi } from 'vitest';
import { queuedWrite } from './queuedWrite';

const never = () => new Promise<void>(() => {});
const offline = () => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

describe('queuedWrite', () => {
  afterEach(() => vi.restoreAllMocks());

  it('waits for the server when online, and passes on a refusal', async () => {
    await expect(queuedWrite(Promise.reject(new Error('refused')))).rejects.toThrow('refused');
  });

  it('does not wait when offline', async () => {
    offline();
    await expect(queuedWrite(never())).resolves.toBeUndefined();
  });

  it('stops waiting when the connection goes during the write', async () => {
    const waiting = queuedWrite(never());
    window.dispatchEvent(new Event('offline'));
    await expect(waiting).resolves.toBeUndefined();
  });
});
