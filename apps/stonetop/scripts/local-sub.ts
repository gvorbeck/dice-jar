import { adminDb, seedSupporterGame } from '@dice-jar/admin';

// A new game as the app makes it (src/lib/game.ts).
const game = { name: '', createdAt: Date.now(), characters: [], schemaVersion: 2 };
await seedSupporterGame(adminDb('demo-stonetop').doc('games/supporter-demo'), game);
process.exit(0); // the Admin SDK keeps its connection open, and vite starts only when this script ends
