import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { newGame } from '@dice-jar/firebase';

await seedSupporterGame(adminDb('demo-mothership').doc('games/supporter-demo'), newGame());
process.exit(0); // the Admin SDK keeps its connection open, and vite starts only when this script ends
