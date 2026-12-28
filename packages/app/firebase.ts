import { initFirestore } from '@dice-jar/firebase';
import { startAuth } from '@dice-jar/supporter/auth';

// The one place that starts Firebase. Home never imports it, so Home stays small.
// Config comes from the VITE_FIREBASE_* env vars of the app (see its .env.example).
export const { app, db } = initFirestore(import.meta.env);
// A browser that gave a game's password reads the game with its sign-in.
startAuth(app, import.meta.env);
