import type { FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth';

/**
 * Starts Firebase Auth at load, so the reads of a browser that gave a game's password carry its sign-in. It signs no one in.
 * VITE_AUTH_EMULATOR ("host:port") points browser tests at the local emulator, as VITE_FIRESTORE_EMULATOR does for Firestore.
 */
export function startAuth(app: FirebaseApp, env: Record<string, string | boolean | undefined>) {
  const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
  const emulator = env['VITE_AUTH_EMULATOR'];
  if (typeof emulator === 'string' && emulator) connectAuthEmulator(auth, `http://${emulator}`, { disableWarnings: true });
}
