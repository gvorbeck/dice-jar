import { firestoreRules } from '@dice-jar/firebase/rules';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { schema } from './model/character';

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
            card: schema.pick({ name: true, level: true, hp: true, hpMax: true }).extend({ careers: z.string().max(200) }),
          },
        },
      ],
      { seats: 'characters' },
    ),
  ).toMatchFileSnapshot('../firestore.rules');
});
