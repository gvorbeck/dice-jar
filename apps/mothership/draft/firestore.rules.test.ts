import { firestoreRules } from '@dice-jar/firebase/rules';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { schema } from '../src/model/character';
import { schema as ship } from '../src/model/ship';

// Step 2b moves this file to src/ and writes firestore.rules from it.
it('firestore.rules comes from the schemas', async () => {
  await expect(
    firestoreRules([
      {
        collection: 'characters',
        field: 'character',
        maxKeys: 30,
        schema,
        card: schema
          .pick({ name: true, className: true, health: true, healthMax: true, stress: true, wounds: true })
          .extend({ woundsMax: z.number().int().min(0).max(9) }),
      },
      {
        collection: 'ships',
        field: 'ship',
        schema: ship,
        card: ship.pick({ name: true, type: true, jump: true, shipClass: true, megadamage: true }),
      },
    ]),
  ).toMatchFileSnapshot('../firestore.rules');
});
