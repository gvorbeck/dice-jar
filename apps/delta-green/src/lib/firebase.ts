import { initFirestore } from '@dice-jar/firebase';
import { startAuth } from '@dice-jar/supporter/auth';

// Config comes from the VITE_FIREBASE_* env vars (see .env.example); `app` is for the Discord function calls.
export const { app, db } = initFirestore(import.meta.env);
// So the reads of a browser that gave a game's password carry its sign-in.
startAuth(app, import.meta.env);
