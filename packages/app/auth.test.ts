import { expect, it, vi } from 'vitest';
import type { FirebaseApp } from 'firebase/app';
import { startAuth } from './auth';

const m = vi.hoisted(() => ({ emulator: vi.fn(), init: vi.fn<(app: unknown, deps: unknown) => string>(() => 'auth') }));
vi.mock('firebase/auth', () => ({ initializeAuth: m.init, connectAuthEmulator: m.emulator, indexedDBLocalPersistence: 'idb' }));

it('starts Auth with the kept sign-in, and the emulator only when the env names one', () => {
  startAuth({} as FirebaseApp, {});
  expect(m.init).toHaveBeenCalledWith({}, { persistence: 'idb' });
  expect(m.emulator).not.toHaveBeenCalled();
  startAuth({} as FirebaseApp, { VITE_AUTH_EMULATOR: '127.0.0.1:9099' });
  expect(m.emulator).toHaveBeenCalledWith('auth', 'http://127.0.0.1:9099', { disableWarnings: true });
});
