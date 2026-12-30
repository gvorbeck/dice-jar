import { firestoreRules } from '@dice-jar/firebase/rules';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { schema } from './model/character';
import { schema as ship } from './model/ship';

// firestore.rules is written from the schemas. After a change of a schema: `npx vitest run src/firestore.rules.test.ts -u`, then read the diff.
it('firestore.rules comes from the schemas', async () => {
  await expect(
    firestoreRules(
      [
        {
          collection: 'characters',
          schema: schema.meta({ maxProperties: 30 }),
          beside: {
            field: 'character',
            card: schema
              .pick({ name: true, className: true, health: true, healthMax: true, stress: true, wounds: true })
              .extend({ woundsMax: z.number().int().min(0).max(9) }),
          },
        },
        {
          collection: 'ships',
          schema: ship,
          beside: { field: 'ship', card: ship.pick({ name: true, type: true, jump: true, shipClass: true, megadamage: true }) },
        },
      ],
      { seats: 'characters' },
    ),
  ).toMatchFileSnapshot('../firestore.rules');
});
