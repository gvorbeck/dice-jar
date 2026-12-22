import { initFirestore } from '@dice-jar/firebase';
import { startAuth } from '@dice-jar/supporter/auth';

// Config comes from the VITE_FIREBASE_* env vars (see .env.example).
export const { app, db } = initFirestore(import.meta.env);
// A browser that gave a game's password reads the game with its sign-in.
startAuth(app, import.meta.env);
