import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteApp, getApps } from 'firebase-admin/app';
import { adminDb, seedSupporterGame } from './index';
import type { DocumentReference } from 'firebase-admin/firestore';

const reset = () => Promise.all(getApps().map((app) => deleteApp(app)));

describe('adminDb', () => {
  beforeEach(reset);
  afterEach(async () => {
    await reset();
    vi.unstubAllEnvs();
  });

  it('uses the emulator project when the emulator is set, and starts the app only once', () => {
    vi.stubEnv('FIRESTORE_EMULATOR_HOST', '127.0.0.1:8080');
    vi.stubEnv('GCLOUD_PROJECT', undefined);
    const first = adminDb('demo-test');
    expect(getApps()[0]?.options.projectId).toBe('demo-test');
    expect(adminDb('demo-test')).toBe(first); // a second app would throw
  });

  it('refuses to run without a key and without the emulator', () => {
    vi.stubEnv('FIRESTORE_EMULATOR_HOST', '');
    vi.stubEnv('GOOGLE_APPLICATION_CREDENTIALS', '');
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => adminDb('demo-test')).toThrow('exit');
    expect(exit).toHaveBeenCalledWith(1);
  });
});

describe('seedSupporterGame', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('writes the game with supporterUntil 365 days ahead', async () => {
    vi.stubEnv('FIRESTORE_EMULATOR_HOST', '127.0.0.1:8080');
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    const set = vi.fn().mockResolvedValue(undefined);
    await seedSupporterGame({ set } as unknown as DocumentReference, { createdAt: 1, schemaVersion: 1 });
    expect(set).toHaveBeenCalledWith({ createdAt: 1, schemaVersion: 1, supporterUntil: 1_000_000 + 365 * 24 * 60 * 60 * 1000 });
  });

  it('refuses to write without the emulator, so it never replaces a real game', async () => {
    vi.stubEnv('FIRESTORE_EMULATOR_HOST', '');
    const set = vi.fn();
    await expect(seedSupporterGame({ set } as unknown as DocumentReference, { createdAt: 1, schemaVersion: 1 })).rejects.toThrow(
      'emulator',
    );
    expect(set).not.toHaveBeenCalled();
  });
});
